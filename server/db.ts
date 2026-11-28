import dns from "dns";
import pg from "pg";
const { Pool } = pg;

let pool: pg.Pool | null = null;
let lastDbError: string | null = null;
let dbConnectionMode: "direct" | "ipv4-pooler" | "unconnected" = "unconnected";

export function getDbDiagnostics() {
  const rawUrl = process.env.DATABASE_URL || "";
  return {
    dbConnected: Boolean(pool),
    dbMode: dbConnectionMode,
    hasDatabaseUrl: Boolean(rawUrl),
    hasDbHost: Boolean(process.env.DB_HOST),
    dbLastError: lastDbError,
  };
}

function createPoolWithConfig(config: pg.PoolConfig): pg.Pool {
  const created = new Pool({
    ...config,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
    keepAlive: true,
    application_name: 'ondc_server',
  });
  // A terminated idle connection is removed from the pool and a fresh one is
  // created on the next request - log it but never crash the process.
  created.on('error', (err) => {
    console.warn('⚠️  PostgreSQL pool connection error (auto-recovering):', err.message);
  });
  return created;
}

async function trySupabaseIpv4Pooler(connectionString: string, requiresSsl: boolean): Promise<pg.Pool | null> {
  let parsed: URL;
  try {
    parsed = new URL(connectionString);
  } catch {
    return null;
  }

  const hostMatch = parsed.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/i);
  if (!hostMatch) return null;

  const projectRef = hostMatch[1];
  const rawUser = decodeURIComponent(parsed.username || "postgres");
  const poolerUser = rawUser.includes(".") ? rawUser : `${rawUser}.${projectRef}`;
  const password = decodeURIComponent(parsed.password || "");
  const database = parsed.pathname.replace(/^\//, "") || "postgres";

  const candidateRegions = Array.from(
    new Set([
      process.env.SUPABASE_REGION,
      "ap-southeast-1",
      "ap-south-1",
      "us-east-1",
      "eu-central-1",
      "us-west-1",
    ].filter(Boolean) as string[])
  );

  for (const region of candidateRegions) {
    const poolerHost = `aws-0-${region}.pooler.supabase.com`;
    const candidatePool = createPoolWithConfig({
      host: poolerHost,
      port: 5432,
      user: poolerUser,
      password,
      database,
      ssl: requiresSsl ? { rejectUnauthorized: false } : { rejectUnauthorized: false },
    });

    try {
      const client = await candidatePool.connect();
      client.release();
      console.log(`✅ Connected to PostgreSQL via Supabase IPv4 Session Pooler (${poolerHost})`);
      return candidatePool;
    } catch (poolerErr: any) {
      await candidatePool.end().catch(() => {});
      console.warn(`⚠️  Supabase pooler attempt failed (${poolerHost}):`, poolerErr?.message || poolerErr);
    }
  }

  return null;
}

export async function connectToDatabase() {
  if (pool) return pool;

  try {
    dns.setDefaultResultOrder?.("ipv4first");
  } catch {
    // Ignore on older Node runtimes
  }

  const connectionString = process.env.DATABASE_URL ||
    `postgresql://${process.env.DB_USER || "postgres"}:${process.env.DB_PASSWORD || "postgres"}@${process.env.DB_HOST || "localhost"}:${process.env.DB_PORT || "5432"}/${process.env.DB_NAME || "ondc"}`;

  const requiresSsl = Boolean(
    process.env.DB_SSL === "true" ||
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("sslmode=require") ||
    process.env.NODE_ENV === "production"
  );

  pool = createPoolWithConfig({
    connectionString,
    ssl: requiresSsl ? { rejectUnauthorized: false } : false,
  });

  // Test primary connection, falling back to Supabase IPv4 Session Pooler on IPv6-only networks (e.g. Render)
  try {
    const client = await pool.connect();
    console.log("✅ Connected to PostgreSQL database");
    client.release();
    dbConnectionMode = "direct";
    lastDbError = null;

    await initializeSchema();
  } catch (error: any) {
    const primaryMsg = (error?.message || String(error)).replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]");
    lastDbError = `primary: ${primaryMsg}`;
    console.warn("⚠️  Primary PostgreSQL connection failed:", primaryMsg);
    await pool.end().catch(() => {});
    pool = null;

    const poolerPool = await trySupabaseIpv4Pooler(connectionString, requiresSsl);
    if (poolerPool) {
      pool = poolerPool;
      dbConnectionMode = "ipv4-pooler";
      lastDbError = null;
      try {
        await initializeSchema();
      } catch (schemaErr: any) {
        console.warn("⚠️  Schema initialization warning:", schemaErr?.message);
      }
      return pool;
    }

    dbConnectionMode = "unconnected";
    if (!process.env.DATABASE_URL && !process.env.DB_HOST) {
      lastDbError = "Neither DATABASE_URL nor DB_HOST is set in environment";
    } else {
      lastDbError = `${lastDbError}; ipv4-pooler fallback also failed`;
    }
    console.warn("⚠️  Database connection failed, running in offline mode:", primaryMsg);
    console.warn("💡 To enable full functionality, please start PostgreSQL and ensure database credentials are correct");
  }

  return pool;
}

export function getPool() {
  if (!pool) {
    return null; // Return null instead of throwing to allow offline mode
  }
  return pool;
}

async function initializeSchema() {
  const pool = getPool();
  const client = await pool.connect();

  try {
    // Users table (stores Clerk user IDs)
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        clerk_user_id VARCHAR(255) UNIQUE,
        email VARCHAR(255),
        name VARCHAR(255),
        ondc_config JSONB,
        deployment_status JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Documents table - create if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        file_path TEXT,
        file_size INTEGER,
        mime_type VARCHAR(100),
        status VARCHAR(20) DEFAULT 'processing',
        extracted_text TEXT,
        extracted_fields JSONB,
        confidence DECIMAL(5, 2),
        ocr_engine VARCHAR(50),
        business_info JSONB,
        validation_result JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Products table
    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        category VARCHAR(100),
        subcategory VARCHAR(100),
        taxonomy_code VARCHAR(50),
        price DECIMAL(10, 2) NOT NULL,
        mrp DECIMAL(10, 2),
        currency VARCHAR(3) DEFAULT 'INR',
        sku VARCHAR(100),
        hsn VARCHAR(20),
        weight DECIMAL(10, 2),
        dimensions JSONB,
        images JSONB,
        tags JSONB,
        in_stock BOOLEAN DEFAULT true,
        stock_quantity INTEGER DEFAULT 0,
         rating DECIMAL(3, 2),
         ondc_compliant BOOLEAN DEFAULT false,
         fulfillment_type VARCHAR(50) DEFAULT 'Delivery',
         country_of_origin VARCHAR(50) DEFAULT 'INDIA',
         metadata JSONB,
         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
       );
     `);

     // Add missing columns for existing databases
     await client.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS fulfillment_type VARCHAR(50) DEFAULT 'Delivery'`);
     await client.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS country_of_origin VARCHAR(50) DEFAULT 'INDIA'`);

    // Onboarding progress table
    await client.query(`
      CREATE TABLE IF NOT EXISTS onboarding_progress (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        step VARCHAR(50) NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        progress INTEGER DEFAULT 0,
        data JSONB,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, step)
      );
    `);

    // Compliance checks table - create if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS compliance_checks (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        business_profile_id VARCHAR(255),
        status VARCHAR(50) DEFAULT 'pending',
        checks_performed JSONB,
        results JSONB,
        issues_found JSONB,
        recommendations JSONB,
        ondc_compliant BOOLEAN DEFAULT false,
        check_type VARCHAR(50) NOT NULL,
        overall_score INTEGER,
        overall_compliance_score DECIMAL(5, 2),
        sections JSONB,
        total_issues INTEGER DEFAULT 0,
        critical_issues INTEGER DEFAULT 0,
        details JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // API tests table
    await client.query(`
      CREATE TABLE IF NOT EXISTS api_tests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        endpoint VARCHAR(255) NOT NULL,
        method VARCHAR(10) NOT NULL,
        status VARCHAR(20),
        response_time INTEGER,
        status_code INTEGER,
        request_payload JSONB,
        response_payload JSONB,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // ONDC applications table
    await client.query(`
      CREATE TABLE IF NOT EXISTS ondc_applications (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        bpp_id VARCHAR(255) NOT NULL,
        bpp_uri TEXT NOT NULL,
        domain VARCHAR(100) NOT NULL,
        application_data JSONB,
        status VARCHAR(50) DEFAULT 'pending',
        compliance_score INTEGER DEFAULT 0,
        product_count INTEGER DEFAULT 0,
        catalog_updated_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Taxonomy mappings table
    await client.query(`
      CREATE TABLE IF NOT EXISTS taxonomy_mappings (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        product_id VARCHAR(255) NOT NULL,
        merchant_category VARCHAR(255),
        ondc_category_id VARCHAR(100),
        ondc_category_name VARCHAR(255),
        taxonomy_code VARCHAR(50),
        confidence DECIMAL(5, 2),
        mapping_reason TEXT,
        suggested_attributes JSONB,
        alternatives JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, product_id)
      );
    `);

    // Business profiles table - stores extracted business information
    await client.query(`
      CREATE TABLE IF NOT EXISTS business_profiles (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL UNIQUE,
        business_name VARCHAR(255),
        owner_name VARCHAR(255),
        gstin VARCHAR(20),
        pan VARCHAR(15),
        udyam VARCHAR(50),
        fssai_license VARCHAR(20),
        shop_license VARCHAR(100),
        registered_address TEXT,
        bank_account_number VARCHAR(50),
        bank_ifsc VARCHAR(15),
        bank_name VARCHAR(100),
        email VARCHAR(255),
        phone VARCHAR(20),
        pincode VARCHAR(10),
        state VARCHAR(100),
        city VARCHAR(100),
        constitution VARCHAR(50),
        business_type VARCHAR(50),
        industry VARCHAR(100),
        extraction_confidence DECIMAL(5, 2),
        verified BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // BPP configurations table - stores generated BPP configs
    await client.query(`
      CREATE TABLE IF NOT EXISTS bpp_configurations (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id VARCHAR(255) NOT NULL UNIQUE,
        bpp_id VARCHAR(255) NOT NULL,
        bpp_uri TEXT NOT NULL,
        domain VARCHAR(100) NOT NULL,
        callback_url TEXT,
        provider_name VARCHAR(255),
        provider_description TEXT,
        support_email VARCHAR(255),
        support_phone VARCHAR(20),
        supported_apis JSONB,
        supported_domains JSONB,
        config_json JSONB,
        catalog_json JSONB,
        status VARCHAR(50) DEFAULT 'draft',
        compliance_score INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE bpp_configurations ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
    `);

    // Orders table - stores BPP orders
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        order_id VARCHAR(255) NOT NULL,
        provider_id VARCHAR(255),
        provider_name VARCHAR(255),
        items JSONB,
        billing JSONB,
        fulfillment JSONB,
        quote JSONB,
        payment JSONB,
        state VARCHAR(50) DEFAULT 'Created',
        total_amount DECIMAL(12, 2),
        transaction_id VARCHAR(255),
        buyer_id VARCHAR(255),
        buyer_name VARCHAR(255),
        delivery_address JSONB,
        tracking_url TEXT,
        cancellation_reason TEXT,
        cancelled_by VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id);
      CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
      CREATE INDEX IF NOT EXISTS idx_onboarding_user_id ON onboarding_progress(user_id);
      CREATE INDEX IF NOT EXISTS idx_compliance_user_id ON compliance_checks(user_id);
      CREATE INDEX IF NOT EXISTS idx_api_tests_user_id ON api_tests(user_id);
      CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_user_id);
      CREATE INDEX IF NOT EXISTS idx_ondc_applications_user_id ON ondc_applications(user_id);
      CREATE INDEX IF NOT EXISTS idx_ondc_applications_bpp_id ON ondc_applications(bpp_id);
      CREATE INDEX IF NOT EXISTS idx_business_profiles_user_id ON business_profiles(user_id);
      CREATE INDEX IF NOT EXISTS idx_bpp_configurations_user_id ON bpp_configurations(user_id);
      CREATE INDEX IF NOT EXISTS idx_bpp_configurations_bpp_id ON bpp_configurations(bpp_id);
      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_order_id ON orders(order_id);
      CREATE INDEX IF NOT EXISTS idx_orders_order_id ON orders(order_id);
    `);

    // Product Analysis table (YOLOv11 results)
    await client.query(`
      CREATE TABLE IF NOT EXISTS product_analysis (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255),
        detected_objects JSONB,
        primary_category VARCHAR(255),
        attributes JSONB,
        colors JSONB,
        confidence_score DECIMAL(5,2),
        processing_method VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // API Logs & Beckn Callbacks tables (for live API Testing & Response Viewer)
    await client.query(`
      CREATE TABLE IF NOT EXISTS api_logs (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id VARCHAR(255) NOT NULL,
        endpoint VARCHAR(255) NOT NULL,
        request_payload JSONB,
        response_payload JSONB,
        status VARCHAR(50) DEFAULT 'success',
        response_time INTEGER,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS callback_logs (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id VARCHAR(255) NOT NULL,
        action VARCHAR(50) NOT NULL,
        payload JSONB,
        transaction_id VARCHAR(255),
        message_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_api_logs_user_id ON api_logs(user_id);
      CREATE INDEX IF NOT EXISTS idx_callback_logs_user_id ON callback_logs(user_id);
    `);

    // Compliance reports table - stores full compliance check reports
    await client.query(`
      CREATE TABLE IF NOT EXISTS compliance_reports (
        id VARCHAR(255) PRIMARY KEY,
        business_id VARCHAR(255),
        user_id VARCHAR(255) NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        issues_count INTEGER DEFAULT 0,
        fixed_issues_count INTEGER DEFAULT 0,
        pending_issues_count INTEGER DEFAULT 0,
        report_data JSONB,
        generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Compliance section scores table
    await client.query(`
      CREATE TABLE IF NOT EXISTS compliance_section_scores (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        report_id VARCHAR(255) NOT NULL REFERENCES compliance_reports(id) ON DELETE CASCADE,
        section_id VARCHAR(255),
        section_name VARCHAR(255),
        score INTEGER DEFAULT 0,
        max_score INTEGER DEFAULT 100,
        issues_count INTEGER DEFAULT 0,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Compliance issues table
    await client.query(`
      CREATE TABLE IF NOT EXISTS compliance_issues (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        report_id VARCHAR(255) NOT NULL REFERENCES compliance_reports(id) ON DELETE CASCADE,
        section VARCHAR(255),
        item_name VARCHAR(255),
        issue_code VARCHAR(50),
        issue_title VARCHAR(255),
        issue_description TEXT,
        severity VARCHAR(20),
        status VARCHAR(20) DEFAULT 'pending',
        solution TEXT,
        auto_fixable BOOLEAN DEFAULT false,
        references_list JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Indexes for compliance tables
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_compliance_reports_user_id ON compliance_reports(user_id);
      CREATE INDEX IF NOT EXISTS idx_compliance_section_scores_report_id ON compliance_section_scores(report_id);
      CREATE INDEX IF NOT EXISTS idx_compliance_issues_report_id ON compliance_issues(report_id);
    `);

    // Migration: Add udyam column to business_profiles if it doesn't exist
    await client.query(`
      DO $$ 
      BEGIN 
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='business_profiles' AND column_name='udyam') THEN
          ALTER TABLE business_profiles ADD COLUMN udyam VARCHAR(50);
        END IF;
      END $$;
    `);

    // User settings table - per-user preferences persisted server-side
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id VARCHAR(255) PRIMARY KEY,
        settings JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Migration: Add missing columns to compliance_checks table
    await client.query(`
      DO $$ 
      BEGIN 
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='business_profile_id') THEN
          ALTER TABLE compliance_checks ADD COLUMN business_profile_id VARCHAR(255);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='status') THEN
          ALTER TABLE compliance_checks ADD COLUMN status VARCHAR(50) DEFAULT 'pending';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='checks_performed') THEN
          ALTER TABLE compliance_checks ADD COLUMN checks_performed JSONB;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='issues_found') THEN
          ALTER TABLE compliance_checks ADD COLUMN issues_found JSONB;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='recommendations') THEN
          ALTER TABLE compliance_checks ADD COLUMN recommendations JSONB;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='ondc_compliant') THEN
          ALTER TABLE compliance_checks ADD COLUMN ondc_compliant BOOLEAN DEFAULT false;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='results') THEN
          ALTER TABLE compliance_checks ADD COLUMN results JSONB;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='compliance_checks' AND column_name='overall_compliance_score') THEN
          ALTER TABLE compliance_checks ADD COLUMN overall_compliance_score DECIMAL(5, 2);
        END IF;
      END $$;
    `);

    // Migration: Ensure UNIQUE constraint on bpp_configurations.user_id
    await client.query(`
      DO $$ 
      BEGIN 
        -- Drop the constraint if it exists with wrong name
        IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bpp_configurations_user_id_key') THEN
          ALTER TABLE bpp_configurations DROP CONSTRAINT bpp_configurations_user_id_key;
        END IF;
        
        -- Add the constraint if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint 
          WHERE conrelid = 'bpp_configurations'::regclass 
          AND contype = 'u' 
          AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'bpp_configurations'::regclass AND attname = 'user_id')]
        ) THEN
          ALTER TABLE bpp_configurations ADD CONSTRAINT bpp_configurations_user_id_unique UNIQUE (user_id);
        END IF;
      END $$;
    `);

    // Migration: Ensure users from other tables exist in users table
    await client.query(`
      INSERT INTO users (id, created_at, updated_at)
      SELECT DISTINCT user_id, NOW(), NOW()
      FROM business_profiles
      ON CONFLICT (id) DO NOTHING;
      
      INSERT INTO users (id, created_at, updated_at)
      SELECT DISTINCT user_id, NOW(), NOW()
      FROM products
      ON CONFLICT (id) DO NOTHING;
    `);

    console.log("\u2705 Database schema initialized and users synced");
  } catch (error: any) {
    // Only throw if it's not a "already exists" type error
    if (error.code !== '23505' && error.code !== '42P07' && error.code !== '42710') {
      console.error("\u274c Failed to initialize schema:", error);
      throw error;
    }
    // If it's a duplicate object error, log and continue
    console.log("\u2705 Database schema already exists, continuing...");
  } finally {
    client.release();
  }
}
