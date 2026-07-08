import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * BPP Auto-Generation Service
 * Automatically generates ONDC Seller App (BPP) configuration and catalog
 */

interface BusinessProfile {
    id: string;
    business_name: string;
    gstin?: string;
    pan?: string;
    email?: string;
    phone?: string;
    registered_address?: string;
    bank_account_number?: string;
    bank_ifsc?: string;
    [key: string]: any;
}

interface Product {
    id: string;
    name: string;
    description: string;
    category: string;
    subcategory?: string;
    taxonomy_code?: string;
    price: number;
    mrp?: number;
    currency?: string;
    sku?: string;
    hsn?: string;
    weight?: number;
    dimensions?: any;
    images?: string[];
    [key: string]: any;
}

interface BPPConfig {
    bpp_id: string;
    bpp_uri: string;
    domain: string;
    country: string;
    city: string;
    provider: {
        id: string;
        descriptor: {
            name: string;
            short_desc: string;
            long_desc: string;
            images: string[];
        };
        locations: Array<{
            id: string;
            gps: string;
            address: {
                street: string;
                city: string;
                state: string;
                country: string;
                area_code: string;
            };
        }>;
        categories: Array<{
            id: string;
            descriptor: {
                name: string;
            };
        }>;
        fulfillments: Array<{
            id: string;
            type: string;
        }>;
        contact: {
            phone: string;
            email: string;
        };
    };
}

interface BPPCatalog {
    items: Array<{
        id: string;
        descriptor: {
            name: string;
            short_desc: string;
            long_desc: string;
            images: string[];
        };
        price: {
            currency: string;
            value: string;
            maximum_value?: string;
        };
        category_id: string;
        fulfillment_id: string;
        location_id: string;
        quantity: {
            available: {
                count: string;
            };
            maximum: {
                count: string;
            };
        };
        tags: {
            [key: string]: string;
        };
    }>;
    categories: Array<{
        id: string;
        descriptor: {
            name: string;
        };
    }>;
}

class BPPAutoGenerationService {
    private pythonPath: string;
    private complianceValidatorPath: string;
    private bppConfigPath: string;
    private bppCatalogPath: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.complianceValidatorPath = path.join(__dirname, '..', '..', 'python', 'compliance_validator.py');
        this.bppConfigPath = path.join(__dirname, '..', '..', 'retail-bpp', 'config', 'bpp-config.json');
        this.bppCatalogPath = path.join(__dirname, '..', '..', 'retail-bpp', 'catalog', 'ondc-catalog.json');
    }

    /**
     * Generate BPP configuration from business profile
     */
    async generateBPPConfig(businessProfile: BusinessProfile): Promise<BPPConfig> {
        console.log('🔧 Generating BPP configuration for:', businessProfile.business_name);

        // Extract domain from business type or default to retail
        const domain = this.mapBusinessTypeToDomain(businessProfile.business_type || 'General Merchandise');

        // Generate BPP ID and URI
        const bppId = this.generateBPPId(businessProfile);
        const bppUri = `http://localhost:5050`; // Default local BPP port

        // Extract location from address
        const location = this.parseAddress(businessProfile.registered_address || businessProfile.address || '');

        const config: any = {
            bpp_id: bppId,
            bpp_uri: bppUri,
            domain: domain,
            country: 'IND',
            city: location.city || 'std:080',
            callback_url: process.env.CALLBACK_URL || 'http://localhost:8080/api/ondc/callback',
            provider: {
                id: `P-${businessProfile.id ? businessProfile.id.substring(0, 8) : '12345'}`,
                descriptor: {
                    name: businessProfile.business_name || 'UrbanFix Home Solutions',
                    short_desc: businessProfile.description ? businessProfile.description.substring(0, 100) : 'Quality Home Solutions & Products',
                    long_desc: businessProfile.description || 'Welcome to UrbanFix Home Solutions. We provide premium quality products and home services with a focus on customer satisfaction and reliability.',
                    images: businessProfile.logo ? [businessProfile.logo] : []
                },
                locations: [
                    {
                        id: 'L1',
                        gps: '12.9716,77.5946', // Bangalore coordinates
                        address: {
                            street: location.street || 'Market Road',
                            city: location.city || 'Bengaluru',
                            state: location.state || 'Karnataka',
                            country: 'IND',
                            area_code: businessProfile.pincode || '560001'
                        }
                    }
                ],
                categories: [],
                fulfillments: [
                    {
                        id: 'F1',
                        type: 'Delivery',
                        tracking: true
                    }
                ],
                contact: {
                    phone: businessProfile.contact_phone || businessProfile.phone || '+91-9988776655',
                    email: businessProfile.contact_email || businessProfile.email || 'support@urbanfix.com'
                }
            },
            business_details: {
                gstin: businessProfile.gstin || '29ABCDE1234F1Z5',
                pan: businessProfile.pan || 'ABCDE1234F',
                udyam: businessProfile.udyam || 'UDYAM-KA-01-0012345'
            }
        };

        // Save configuration
        await fs.writeFile(this.bppConfigPath, JSON.stringify(config, null, 2));
        console.log('✅ BPP configuration generated and saved to:', this.bppConfigPath);

        return config as BPPConfig;
    }

    /**
     * Generate BPP catalog from products
     */
    async generateBPPCatalog(products: Product[]): Promise<BPPCatalog> {
        console.log(`🔧 Generating BPP catalog from ${products.length} products...`);

        // Extract unique categories
        const categoriesMap = new Map<string, string>();
        products.forEach(product => {
            const categoryId = product.taxonomy_code || product.mapped_taxonomy_code || `CAT-${product.category}`;
            if (!categoriesMap.has(categoryId)) {
                categoriesMap.set(categoryId, product.category);
            }
        });

        const categories = Array.from(categoriesMap.entries()).map(([id, name]) => ({
            id,
            descriptor: { name }
        }));

        // Convert products to ONDC catalog format with all required fields
        const items = products.map(product => {
            // Ensure we have proper taxonomy code
            const categoryId = product.taxonomy_code || product.mapped_taxonomy_code || `CAT-${product.category}`;

            // Ensure description exists
            const shortDesc = product.description
                ? product.description.substring(0, 100)
                : `${product.name} - Quality product`;
            const longDesc = product.description || `${product.name} - High quality product with excellent features`;

            return {
                id: product.id,
                descriptor: {
                    name: product.name || 'Product',
                    short_desc: shortDesc,
                    long_desc: longDesc,
                    images: product.images || []
                },
                price: {
                    currency: product.currency || 'INR',
                    value: (product.price || 0).toString(),
                    maximum_value: (product.mrp || product.price || 0).toString()
                },
                category_id: categoryId,
                fulfillment_id: 'F1',
                location_id: 'L1',
                quantity: {
                    available: {
                        count: (product.stock_quantity || 100).toString()
                    },
                    maximum: {
                        count: '999'
                    }
                },
                tags: {
                    sku: product.sku || '',
                    hsn: product.hsn || '',
                    weight: product.weight?.toString() || '',
                    ...product.metadata
                }
            };
        });

        const catalog: BPPCatalog = {
            items,
            categories
        };

        // Save catalog
        await fs.writeFile(this.bppCatalogPath, JSON.stringify(catalog, null, 2));
        console.log('✅ BPP catalog generated');

        return catalog;
    }

    /**
     * Validate BPP configuration for compliance
     */
    async validateBPPConfig(config: BPPConfig): Promise<any> {
        console.log('🔍 Validating BPP configuration...');

        return new Promise((resolve, reject) => {
            const pythonProcess = spawn(this.pythonPath, [
                this.complianceValidatorPath
            ], {
                env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
            });

            let output = '';
            let errorOutput = '';

            // Send config as JSON to stdin
            pythonProcess.stdin.write(JSON.stringify({
                data: config,
                data_type: 'bpp_config'
            }));
            pythonProcess.stdin.end();

            pythonProcess.stdout.setEncoding('utf8');
            pythonProcess.stderr.setEncoding('utf8');

            pythonProcess.stdout.on('data', (data) => {
                output += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (code === 0) {
                    try {
                        const result = JSON.parse(output);
                        console.log(`✅ Validation complete - Score: ${result.score}/100`);
                        resolve(result);
                    } catch (error) {
                        console.error('Failed to parse validation result:', output);
                        reject(new Error(`Failed to parse validation result: ${error}`));
                    }
                } else {
                    console.error('Validation stderr:', errorOutput);
                    console.error('Validation stdout:', output);
                    reject(new Error(`Validation failed: ${errorOutput || output || 'Unknown error'}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start Python process: ${error.message}`));
            });
        });
    }

    /**
     * Validate BPP catalog for compliance
     */
    async validateBPPCatalog(catalog: BPPCatalog): Promise<any> {
        console.log('🔍 Validating BPP catalog...');

        return new Promise((resolve, reject) => {
            const pythonProcess = spawn(this.pythonPath, [
                this.complianceValidatorPath
            ], {
                env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
            });

            let output = '';
            let errorOutput = '';

            // Send catalog as JSON to stdin
            pythonProcess.stdin.write(JSON.stringify({
                data: { 'bpp/providers': [{ items: catalog.items, categories: catalog.categories }] },
                data_type: 'catalog'
            }));
            pythonProcess.stdin.end();

            pythonProcess.stdout.setEncoding('utf8');
            pythonProcess.stderr.setEncoding('utf8');

            pythonProcess.stdout.on('data', (data) => {
                output += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (code === 0) {
                    try {
                        const result = JSON.parse(output);
                        console.log(`✅ Catalog validation complete - Score: ${result.score}/100`);
                        resolve(result);
                    } catch (error) {
                        console.error('Failed to parse catalog validation result:', output);
                        reject(new Error(`Failed to parse validation result: ${error}`));
                    }
                } else {
                    console.error('Catalog validation stderr:', errorOutput);
                    console.error('Catalog validation stdout:', output);
                    reject(new Error(`Catalog validation failed: ${errorOutput || output || 'Unknown error'}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start Python process: ${error.message}`));
            });
        });
    }

    /**
     * Generate complete BPP setup
     */
    async generateCompleteBPP(
        businessProfile: BusinessProfile,
        products: Product[]
    ): Promise<{
        config: BPPConfig;
        catalog: BPPCatalog;
        configValidation: any;
        catalogValidation: any;
        certificationReady: boolean;
    }> {
        console.log('🚀 Starting complete BPP generation...');

        // Generate config
        const config = await this.generateBPPConfig(businessProfile);

        // Generate catalog
        const catalog = await this.generateBPPCatalog(products);

        // Validate both
        const configValidation = await this.validateBPPConfig(config);
        const catalogValidation = await this.validateBPPCatalog(catalog);

        // Check if certification ready
        const certificationReady =
            configValidation.compliant &&
            catalogValidation.compliant &&
            configValidation.score >= 80 &&
            catalogValidation.score >= 80;

        console.log(`\n${'='.repeat(50)}`);
        console.log('BPP GENERATION SUMMARY');
        console.log('='.repeat(50));
        console.log(`Config Score: ${configValidation.score}/100`);
        console.log(`Catalog Score: ${catalogValidation.score}/100`);
        console.log(`Certification Ready: ${certificationReady ? '✅ YES' : '❌ NO'}`);
        console.log('='.repeat(50));

        return {
            config,
            catalog,
            configValidation,
            catalogValidation,
            certificationReady
        };
    }

    // Helper methods

    private mapBusinessTypeToDomain(businessType: string): string {
        const domainMap: { [key: string]: string } = {
            'retail': 'ONDC:RET10',
            'grocery': 'ONDC:RET10',
            'food': 'ONDC:RET11',
            'restaurant': 'ONDC:RET11',
            'fashion': 'ONDC:RET12',
            'electronics': 'ONDC:RET13',
            'home': 'ONDC:RET14',
            'beauty': 'ONDC:RET15',
            'health': 'ONDC:RET16'
        };

        return domainMap[businessType.toLowerCase()] || 'ONDC:RET10';
    }

    private generateBPPId(businessProfile: BusinessProfile): string {
        // Generate BPP ID from business name
        const name = businessProfile.business_name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');

        return `${name}.ondc.in`;
    }

    private generateBPPUri(businessProfile: BusinessProfile): string {
        const bppId = this.generateBPPId(businessProfile);
        return `https://${bppId}`;
    }

    private parseAddress(address: string): {
        street: string;
        city: string;
        state: string;
        pincode: string;
    } {
        // Simple address parsing (can be enhanced with NLP)
        const parts = address.split(',').map(p => p.trim());

        return {
            street: parts[0] || '',
            city: parts[parts.length - 2] || '',
            state: parts[parts.length - 1] || '',
            pincode: address.match(/\d{6}/)?.[0] || ''
        };
    }
}

// Export singleton instance
export const bppAutoGenerationService = new BPPAutoGenerationService();
