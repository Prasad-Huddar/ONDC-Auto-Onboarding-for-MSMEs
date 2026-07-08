import { Router, Request, Response } from 'express';

// Try to import OpenAI, fallback if not available
let OpenAI: any = null;
try {
  const openaiModule = require('openai');
  OpenAI = openaiModule.default || openaiModule;
} catch (error) {
  console.warn('OpenAI package not available, using enhanced fallback responses');
}

const router = Router();

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AIRequest {
  messages: Message[];
}

// Comprehensive ONDC Knowledge Base for AI Context
const ONDC_KNOWLEDGE_BASE = `
# ONDC (Open Network for Digital Commerce) Platform

## What is ONDC?
ONDC is India's open e-commerce network that enables interoperability between different platforms, allowing buyers to discover and purchase products from any seller through any buyer app. It was launched by the Government of India to democratize e-commerce and promote fair competition.

## Key Features of Our ONDC Auto-Onboarder Platform

### 1. AI-Powered Document Processing
- **OCR Technology**: Extracts text from business documents with 90%+ accuracy
- **Supported Formats**: PDF, JPG, PNG (up to 10MB)
- **Auto-Categorization**: Automatically identifies document types
- **Data Validation**: Cross-verifies extracted information

### 2. Intelligent Catalog Generation
- **Computer Vision**: Analyzes product images for automatic categorization
- **Bulk Processing**: Handles 1000+ products simultaneously
- **ONDC Compliance**: Generates listings that meet all platform requirements
- **Smart Descriptions**: AI-generated product descriptions and specifications

### 3. Real-time Compliance Validation
- **Automated Checking**: Validates against 200+ ONDC requirements
- **Scoring System**: 0-100 compliance score with detailed feedback
- **Issue Resolution**: Provides specific fixes for non-compliance
- **Regulatory Updates**: Stays current with changing ONDC policies

### 4. Complete API Testing Suite
- **Sandbox Environment**: Safe testing without affecting production
- **Comprehensive Coverage**: Tests all ONDC API endpoints
- **Performance Monitoring**: Response times, success rates, uptime
- **Error Diagnostics**: Detailed error analysis and solutions

### 5. Analytics & Insights
- **Performance Metrics**: Sales, conversion rates, customer behavior
- **Optimization Recommendations**: AI-powered suggestions for improvement
- **Competitive Analysis**: Market positioning and pricing insights
- **Real-time Dashboards**: Live monitoring of business performance

## ONDC Onboarding Process

### Step 1: Business Verification
**Required Documents:**
- GST Certificate (mandatory)
- PAN Card (mandatory)
- FSSAI License (for food businesses)
- Shop & Establishment License
- Business Address Proof
- Bank Account Details
- Owner ID Proof

### Step 2: Catalog Creation
**Product Information:**
- High-quality product images (minimum 500x500px)
- Detailed descriptions
- Pricing information
- Category classification
- Inventory management
- Delivery options

### Step 3: Technical Integration
**API Requirements:**
- Search & Discovery APIs
- Catalog Management APIs
- Order Processing APIs
- Payment Integration APIs
- Logistics Integration APIs

### Step 4: Compliance & Testing
**Validation Checks:**
- Business eligibility verification
- Product catalog standards
- API endpoint compliance
- Security protocol adherence
- Performance benchmarks

### Step 5: Go-Live Preparation
**Final Steps:**
- Production environment setup
- Payment gateway integration
- Logistics partner onboarding
- Customer support setup
- Marketing and launch preparation

## ONDC Technical Specifications

### API Standards
- RESTful API design
- JSON data format
- OAuth 2.0 authentication
- Rate limiting: 1000 requests/minute
- Response time: <2 seconds
- Uptime SLA: 99.9%

### Data Formats
- Product catalog: ONDC standard schema
- Order management: Standardized order flow
- Payment processing: Multiple gateway support
- Logistics integration: Real-time tracking

### Security Requirements
- End-to-end encryption
- GDPR compliance
- PCI DSS for payments
- Regular security audits
- Data backup and recovery

## Common Challenges & Solutions

### Document Processing Issues
- **Large Files**: Compress or split into smaller chunks
- **Poor Quality**: Ensure good lighting and clear text
- **Wrong Format**: Convert to PDF/JPG before upload
- **OCR Failures**: Use higher resolution images

### Catalog Generation Problems
- **Wrong Categories**: Add descriptive keywords
- **Poor Images**: Use high-resolution product photos
- **Bulk Upload Failures**: Process in smaller batches
- **Description Issues**: Provide detailed product information

### Compliance Challenges
- **Missing Fields**: Complete all mandatory information
- **API Timeouts**: Check network connectivity
- **Authentication Errors**: Verify API keys and credentials
- **Data Format Issues**: Use correct ONDC schemas

### API Integration Difficulties
- **Endpoint Errors**: Verify API URLs and methods
- **Authentication Issues**: Check token validity
- **Rate Limiting**: Implement proper request throttling
- **Data Validation**: Ensure correct payload structure

## Success Metrics

### Time Savings
- Traditional onboarding: 4-6 weeks
- Our platform: 2-3 hours
- Efficiency gain: 95% time reduction

### Cost Reduction
- Traditional development: ₹85K-130K
- Our platform: ₹12K-25K
- Cost savings: 70-80% reduction

### Success Rates
- Document processing: 95% accuracy
- Catalog generation: 98% compliance
- API integration: 99% success rate
- Overall onboarding: 96% completion rate

## Support & Resources

### Documentation
- ONDC Official Documentation
- API Reference Guides
- Integration Tutorials
- Best Practices Guide

### Community Support
- Developer Forums
- Knowledge Base
- Video Tutorials
- Live Webinars

### Technical Support
- 24/7 Chat Support
- Email Support
- Phone Support
- Priority Escalation

This knowledge base provides comprehensive information about ONDC and our platform's capabilities. Use this context to provide accurate, helpful responses to users.
`;

// Function to call OpenAI API directly using fetch (works without openai package)
async function callOpenAI(messages: Message[], userContext?: string): Promise<string> {
  const apiKey = process.env.VITE_OPENAI_API_KEY || process.env.OPENAI_API_KEY;

  // If OpenAI package is available, use it
  if (OpenAI && apiKey && apiKey !== 'your_openai_api_key_here') {
    try {
      const client = new OpenAI({
        apiKey: apiKey,
      });

      const systemPrompt = `You are a friendly, conversational AI assistant for the ONDC (Open Network for Digital Commerce) Auto-Onboarder platform.

${ONDC_KNOWLEDGE_BASE}

You are like a helpful friend who knows everything about ONDC onboarding. Respond naturally and conversationally, just like a human would. Be friendly, use appropriate emojis, and provide accurate information.

Guidelines:
- Be conversational and friendly, like chatting with a knowledgeable friend
- Use the ONDC knowledge base to provide accurate information
- Respond naturally to greetings and casual conversation
- Be time-aware (good morning/afternoon/evening based on current time)
- Keep responses helpful and informative
- Use emojis appropriately but not excessively
- Be encouraging and supportive

Current user context: ${userContext || 'New user exploring the platform'}
Current time: ${new Date().toLocaleTimeString()}`;

      const openaiMessages = [
        { role: 'system', content: systemPrompt },
        ...messages.map(msg => ({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: msg.content
        }))
      ];

      const completion = await client.chat.completions.create({
        model: process.env.VITE_AI_MODEL || 'gpt-4',
        messages: openaiMessages,
        temperature: parseFloat(process.env.VITE_AI_TEMPERATURE || '0.8'),
        max_tokens: parseInt(process.env.VITE_AI_MAX_TOKENS || '1000'),
        presence_penalty: 0.1,
        frequency_penalty: 0.1
      });

      return completion.choices[0].message.content || 'I apologize, but I couldn\'t generate a response. Please try again.';

    } catch (error) {
      console.error('OpenAI API error:', error);
    }
  }

  // Direct fetch approach (works even without openai package)
  if (apiKey && apiKey !== 'your_openai_api_key_here') {
    try {
      const systemPrompt = `You are a friendly, conversational AI assistant for the ONDC (Open Network for Digital Commerce) Auto-Onboarder platform.

${ONDC_KNOWLEDGE_BASE}

You are like a helpful friend who knows everything about ONDC onboarding. Respond naturally and conversationally, just like a human would. Be friendly, use appropriate emojis, and provide accurate information.

Guidelines:
- Be conversational and friendly, like chatting with a knowledgeable friend
- Use the ONDC knowledge base to provide accurate information
- Respond naturally to greetings and casual conversation
- Be time-aware (good morning/afternoon/evening based on current time)
- Keep responses helpful and informative
- Use emojis appropriately but not excessively
- Be encouraging and supportive

Current user context: ${userContext || 'New user exploring the platform'}
Current time: ${new Date().toLocaleTimeString()}`;

      const openaiMessages = [
        { role: 'system', content: systemPrompt },
        ...messages.map(msg => ({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: msg.content
        }))
      ];

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: process.env.VITE_AI_MODEL || 'gpt-4',
          messages: openaiMessages,
          temperature: parseFloat(process.env.VITE_AI_TEMPERATURE || '0.8'),
          max_tokens: parseInt(process.env.VITE_AI_MAX_TOKENS || '1000'),
          presence_penalty: 0.1,
          frequency_penalty: 0.1
        })
      });

      if (response.ok) {
        const data = await response.json();
        return data.choices[0].message.content || 'I apologize, but I couldn\'t generate a response. Please try again.';
      }
    } catch (error) {
      console.error('Direct OpenAI fetch error:', error);
    }
  }

  // Enhanced conversational fallback when OpenAI is not available
  console.log('Using enhanced conversational fallback AI responses');
  return generateConversationalResponse(messages[messages.length - 1].content, messages);
}

// Natural conversational response generator (like ChatGPT)
function generateConversationalResponse(userMessage: string, conversationHistory: Message[]): string {
  const message = userMessage.toLowerCase().trim();
  const currentHour = new Date().getHours();
  const conversationLength = conversationHistory.length;

  // Time-based greetings
  const getTimeBasedGreeting = () => {
    if (currentHour < 12) return "Good morning";
    if (currentHour < 17) return "Good afternoon";
    return "Good evening";
  };

  // Handle simple greetings and casual conversation
  if (message.match(/^(hi|hello|hey|good morning|good afternoon|good evening|morning|afternoon|evening)$/)) {
    const timeGreeting = getTimeBasedGreeting();
    if (conversationLength <= 2) {
      return `${timeGreeting}! 👋 I'm your ONDC AI assistant. I'm here to help you with anything related to onboarding to the ONDC network. Whether you need help with documents, catalog generation, compliance, or just have questions about how ONDC works, I'm here to help! What would you like to know?`;
    } else {
      return `${timeGreeting}! How can I help you today?`;
    }
  }

  // Handle thanks and acknowledgments
  if (message.match(/^(thanks?|thank you|thx|ty)$/)) {
    return "You're welcome! 😊 Is there anything else I can help you with regarding your ONDC onboarding?";
  }

  // Handle bye/goodbye
  if (message.match(/^(bye|goodbye|see you|later|cya)$/)) {
    return "Goodbye! 👋 Feel free to come back anytime if you need help with your ONDC onboarding. Have a great day!";
  }

  // Handle how are you
  if (message.match(/(how are you|how's it going|how do you do)/)) {
    return "I'm doing great, thanks for asking! 🤖 I'm always ready to help with ONDC onboarding. How about you? What can I help you with today?";
  }

  // Handle yes/no responses
  if (message.match(/^(yes|yeah|yep|sure|okay|ok)$/)) {
    return "Great! What would you like to know about ONDC or your onboarding process?";
  }

  if (message.match(/^(no|nope|nah)$/)) {
    return "No problem at all! If you change your mind or have any questions later, just let me know. I'm here to help! 😊";
  }

  // Handle questions about capabilities
  if (message.match(/(what can you do|what do you do|help me|what are you|who are you)/)) {
    return "I'm your friendly ONDC AI assistant! 🤖 I can help you with:\n\n🚀 **Getting started** with ONDC onboarding\n📄 **Document processing** and requirements\n📦 **Catalog generation** and product listings\n✅ **Compliance checking** and validation\n🔧 **API integration** and testing\n🆘 **Troubleshooting** any issues\n💰 **Pricing and costs**\n⏰ **Timeline estimates**\n\nWhat specific area would you like help with?";
  }

  // Now handle ONDC-specific queries with natural responses
  const intent = detectIntent(message);

  switch (intent) {
    case 'start':
      return `Awesome! Let's get you started with ONDC onboarding! 🚀

Here's your streamlined journey:
**6 Steps to ONDC Success:**
1. 📄 Upload your business documents (GST, PAN, etc.)
2. 📦 Generate your product catalog with AI
3. ✅ Run compliance validation
4. 🔧 Test API integrations safely
5. 📊 Optimize and analyze performance
6. 🎯 Go live on the ONDC network!

**⏰ Time:** Just 2-3 hours (vs 4-6 weeks traditionally)
**💰 Savings:** ₹60K-100K compared to custom development

Would you like me to guide you through the first step, or do you have questions about any specific part?`;

    case 'documents':
      return `Let's talk about documents! 📄 Every business needs these for ONDC:

**Essential Documents:**
• ✅ GST Certificate (most important)
• ✅ PAN Card (for tax verification)
• ✅ Business Address Proof (utility bill/shop license)
• ✅ FSSAI License (if you sell food)
• ✅ Bank Account Details (for payments)

**Quick Upload Process:**
1. Go to "Business Documents" in your dashboard
2. Click "Upload Documents"
3. Select files (PDF/JPG up to 10MB each)
4. Our AI processes everything automatically
5. Review and confirm the extracted information

**Pro Tips:**
• Make sure documents are clear and well-lit
• PDF format works best for multi-page docs
• Everything is encrypted and secure

Need help with a specific document or having upload issues?`;

    case 'catalog':
      return `Product catalog creation is where the magic happens! 📦✨

**How Our AI Catalog Works:**
• Upload product images or descriptions
• AI analyzes everything with computer vision
• Automatically creates ONDC-compliant listings
• Handles thousands of products at once
• Smart categorization and descriptions

**What You Provide:**
• High-quality product photos (500x500px minimum)
• Basic details (name, price, description)
• Category hints (optional - AI figures it out)

**Amazing Results:**
• 98% ONDC compliance rate
• Processes 1000+ products per hour
• Multi-language support
• Smart pricing optimization

Want to see how it works or need tips for great product photos?`;

    case 'compliance':
      return `Compliance is crucial for ONDC success! ✅ Let's make sure everything is perfect.

**What We Check:**
• Business verification and eligibility
• Product catalog standards
• API requirements and security
• Data format compliance
• Performance benchmarks

**Scoring System:** 0-100 points
• 85+ = Ready for production! 🎉
• 70-84 = Minor fixes needed
• Below 70 = Need more work

**Common Fixes:**
• Add missing mandatory fields
• Correct product categories
• Improve image quality
• Fix API endpoints

Our system gives you specific, actionable fixes for any issues. Ready to run a compliance check?`;

    case 'api':
      return `API integration made simple! 🔧 Let's get your systems talking.

**What We Test:**
• Search & Discovery APIs
• Catalog Management
• Order Processing
• Payment Integration
• Logistics & Delivery

**Safe Testing Environment:**
• 🏖️ Sandbox - Practice safely
• 🏭 Production - Go live when ready

**Performance Goals:**
• Response time: <2 seconds
• Success rate: >99%
• Uptime: 99.9% SLA

**Integration Support:**
• Step-by-step guides
• Code examples
• Webhook setup
• Error troubleshooting

Need help with a specific API or testing setup?`;

    case 'pricing':
      return `Let's talk costs and savings! 💰📊

**Our Pricing Plans:**
• **Basic:** ₹12,000 (up to 500 products)
• **Professional:** ₹18,000 (up to 2000 products)
• **Enterprise:** ₹25,000 (unlimited products)

**What You Get:**
• Complete ONDC onboarding
• AI document processing
• Catalog generation
• Compliance validation
• API testing suite
• 6 months support

**ROI Reality:**
• Traditional development: ₹85K-130K
• Our platform: ₹12K-25K
• Time savings: 4-6 weeks → 2-3 hours
• Break-even: Usually within 30-60 days

All prices are one-time fees with no hidden costs. Need a custom quote?`;

    case 'time':
      return `Timeline expectations are important! ⏰ Let's set realistic expectations.

**Traditional ONDC Onboarding:**
• Business setup: 1-2 weeks
• Document collection: 1 week
• Catalog creation: 2-3 weeks
• API development: 2-3 weeks
• Testing & launch: 1 week
• **Total: 4-6 weeks**

**Our AI-Powered Approach:**
• Document processing: 30 minutes
• Catalog generation: 1-2 hours
• Compliance check: 30 minutes
• API testing: 1 hour
• Final setup: 30 minutes
• **Total: 2-3 hours**

**The Magic Behind Speed:**
• AI OCR processes documents instantly
• Bulk catalog generation at scale
• Automated compliance validation
• Pre-built API integrations

Most businesses complete everything in a single day! 🚀`;

    case 'features':
      return `Our platform has some amazing features! ✨ Here's what makes us special:

**AI-Powered Features:**
• 🧠 Smart OCR - 90%+ document accuracy
• 👁️ Computer Vision - Automatic product analysis
• 📝 AI Writing - Generates product descriptions
• ✅ Auto-Validation - Real-time compliance checks
• 📊 Analytics - Performance insights

**Business Benefits:**
• ⚡ 80% Automation - Less manual work
• 🎯 95% Accuracy - Fewer errors
• ⏰ 70% Time Savings - Hours instead of weeks
• 💰 Cost Reduction - Save ₹60K-100K

**Technical Excellence:**
• 🔒 Bank-level security
• 🌐 Multi-language support
• 📱 Mobile-responsive
• ⚡ Sub-1s response times
• 🔄 Real-time sync

**User Experience:**
• 🎨 Beautiful, intuitive interface
• 📚 Comprehensive documentation
• 💬 24/7 AI support (that's me!)
• 🎯 Guided workflows
• 📞 Priority support

Which feature interests you most?`;

    case 'ondc':
      return `ONDC is really exciting! 🌐 Let me explain what makes it special.

**What is ONDC?**
Open Network for Digital Commerce - India's answer to creating a fair, competitive e-commerce ecosystem. Instead of a few big players controlling everything, ONDC lets any seller reach any buyer through any app.

**Why It Matters:**
• 🎯 **Fair Competition** - Level playing field for all businesses
• 📈 **Growth Opportunity** - Access millions of potential customers
• 💰 **Cost Savings** - No platform-specific development needed
• 🔓 **Freedom** - Own your customer relationships
• 📊 **Transparency** - Clear pricing and fair practices

**How It Works:**
1. Unified digital marketplace for everyone
2. Common standards and APIs
3. Interoperable apps and services
4. Government-backed infrastructure

**Benefits for You:**
• Reach customers on any e-commerce app
• Lower costs than traditional marketplaces
• Own your data and customer relationships
• Scale nationally from day one

Our platform makes joining ONDC effortless! What aspect interests you most?`;

    case 'help':
      return `I'm here to help! 🆘 Let's solve whatever you're dealing with.

**Common Quick Fixes:**

**📄 Document Issues:**
• Large files? Compress or split them
• Wrong format? Convert to PDF/JPG
• Poor quality? Better lighting helps
• Upload fails? Check file size (<10MB)

**📦 Catalog Problems:**
• Wrong categories? Add descriptive keywords
• Poor images? Use high-res photos (500x500px+)
• Bulk fails? Try smaller batches
• Descriptions missing? Provide more details

**✅ Compliance Concerns:**
• Low score? Add mandatory fields
• API errors? Check endpoints
• Wrong data? Fix schema issues
• Timeouts? Verify network

**🔧 API Challenges:**
• Auth fails? Regenerate keys
• Rate limits? Add delays
• Webhooks broken? Check URLs
• Data errors? Validate payloads

**🚀 General Help:**
• First time? Follow the guided setup
• Stuck? Check our documentation
• Need examples? View sample data
• Complex setup? Schedule a call

What specific issue are you facing? I'll give you targeted solutions!`;

    default:
      // Context-aware general response
      if (conversationLength <= 2) {
        return `Hi there! 👋 I'm your ONDC AI assistant, and I'm excited to help you with your onboarding journey!

I know everything about ONDC (Open Network for Digital Commerce) and can guide you through:
• 🚀 Getting started with onboarding
• 📄 Document requirements and processing
• 📦 AI-powered catalog generation
• ✅ Compliance validation and fixes
• 🔧 API integration and testing
• 💰 Pricing and cost savings
• ⏰ Timeline expectations

What would you like to explore first? Feel free to ask anything - I'm here to make your ONDC journey smooth and successful!`;
      } else {
        return `I'd love to help! 🤖 What specific question do you have about ONDC onboarding? Whether it's about documents, catalog creation, compliance, APIs, or anything else - just let me know and I'll provide detailed guidance.

You can ask me things like:
• "How do I upload documents?"
• "What's the onboarding timeline?"
• "How does catalog generation work?"
• "What are the compliance requirements?"

What's on your mind?`;
      }
  }
}

// Intent detection for fallback responses
function detectIntent(msg: string) {
  const intents = {
    start: ['start', 'begin', 'getting started', 'first', 'onboard'],
    documents: ['document', 'upload', 'gst', 'pan', 'fssai', 'certificate'],
    catalog: ['catalog', 'product', 'generate', 'listing', 'inventory'],
    compliance: ['compliance', 'check', 'validate', 'requirements', 'rules'],
    api: ['api', 'test', 'endpoint', 'sandbox', 'integration'],
    pricing: ['cost', 'price', 'pricing', 'money', 'fees', 'payment'],
    time: ['time', 'duration', 'how long', 'timeline', 'schedule'],
    help: ['help', 'support', 'stuck', 'problem', 'error', 'issue'],
    features: ['features', 'capabilities', 'what can you do', 'functionality'],
    ondc: ['what is ondc', 'ondc', 'open network', 'digital commerce']
  };

  for (const [intent, keywords] of Object.entries(intents)) {
    if (keywords.some(keyword => msg.includes(keyword))) {
      return intent;
    }
  }
  return 'general';
}

// Enhanced fallback response generator (used when OpenAI is unavailable)
function generateFallbackResponse(userMessage: string, conversationHistory: Message[]): string {
  const message = userMessage.toLowerCase();

  // Enhanced intent detection with more keywords
  const detectIntent = (msg: string) => {
    const intents = {
      start: ['start', 'begin', 'getting started', 'first', 'onboard', 'how to start', 'new user'],
      documents: ['document', 'upload', 'gst', 'pan', 'fssai', 'certificate', 'business documents'],
      catalog: ['catalog', 'product', 'generate', 'listing', 'inventory', 'products', 'items'],
      compliance: ['compliance', 'check', 'validate', 'requirements', 'rules', 'standards'],
      api: ['api', 'test', 'endpoint', 'sandbox', 'integration', 'technical'],
      pricing: ['cost', 'price', 'pricing', 'money', 'fees', 'payment'],
      time: ['time', 'duration', 'how long', 'timeline', 'schedule'],
      help: ['help', 'support', 'stuck', 'problem', 'error', 'issue', 'troubleshoot'],
      features: ['features', 'capabilities', 'what can you do', 'functionality'],
      ondc: ['what is ondc', 'ondc', 'open network', 'digital commerce']
    };

    for (const [intent, keywords] of Object.entries(intents)) {
      if (keywords.some(keyword => msg.includes(keyword))) {
        return intent;
      }
    }
    return 'general';
  };

  const intent = detectIntent(message);

  switch (intent) {
    case 'start':
      return `🚀 **Welcome to ONDC Onboarding!**

I'm here to guide you through the entire process. Here's your streamlined journey:

**📋 6-Step ONDC Success Path:**
1. **📄 Business Verification** - Upload your documents (GST, PAN, etc.)
2. **📦 Smart Catalog Creation** - AI generates your product listings
3. **✅ Compliance Validation** - Automated ONDC requirement checks
4. **🔧 API Integration Testing** - Safe sandbox environment testing
5. **📊 Performance Optimization** - Analytics and insights
6. **🎯 Live Launch** - Go live on ONDC network

**⏰ Your Time Investment:** Just 2-3 hours (vs. 4-6 weeks traditionally)
**💰 Cost Savings:** ₹12K-25K (vs. ₹85K-130K for custom development)

Would you like me to walk you through any specific step, or shall we start with document upload?`;

    case 'documents':
      return `📄 **Document Processing Made Simple**

**Required for ONDC Onboarding:**
• ✅ **GST Certificate** (mandatory for all businesses)
• ✅ **PAN Card** (mandatory for tax verification)
• ✅ **Business Address Proof** (utility bill/shop license)
• ✅ **FSSAI License** (mandatory for food businesses)
• ✅ **Bank Account Details** (for payment processing)
• ✅ **Product Images** (minimum 500x500px, high quality)

**Upload Process:**
1. Navigate to "Business Documents" section
2. Click "Upload Documents"
3. Select files (PDF/JPG/PNG, max 10MB each)
4. Our AI OCR processes automatically
5. Review and confirm extracted data

**Pro Tips:**
• Ensure good lighting for document photos
• Use PDF format for multi-page documents
• Compress large files if needed
• All data is encrypted and GDPR compliant

Need help with a specific document type or troubleshooting upload issues?`;

    case 'catalog':
      return `📦 **AI-Powered Catalog Generation**

**How Our Smart Catalog Works:**
• **Computer Vision Analysis** - AI examines your product images
• **Automatic Categorization** - Matches ONDC category standards
• **Smart Descriptions** - Generates SEO-friendly product details
• **Bulk Processing** - Handles thousands of products simultaneously
• **Quality Validation** - Ensures ONDC compliance

**What You Need to Provide:**
• High-resolution product images (500x500px minimum)
• Basic product information (name, price, description)
• Category hints (optional - AI will suggest)
• Inventory levels and availability

**Key Features:**
• **98% ONDC Compliance Rate** - Meets all platform requirements
• **Multi-language Support** - Automatic translations
• **Price Optimization** - AI suggests competitive pricing
• **Duplicate Detection** - Prevents catalog errors

**Success Metrics:**
• Processing speed: 1000+ products per hour
• Accuracy rate: 95%+ for text extraction
• Compliance score: Average 92/100

Would you like to see sample catalog outputs or learn about best practices for product photography?`;

    case 'compliance':
      return `✅ **ONDC Compliance Assurance**

**What We Validate:**
• **Business Eligibility** - Legal requirements and documentation
• **Product Standards** - ONDC catalog format compliance
• **API Requirements** - Technical integration standards
• **Security Protocols** - Data protection and encryption
• **Performance Benchmarks** - Response times and reliability

**Compliance Scoring (0-100):**
• 85-100: ✅ Ready for production
• 70-84: ⚠️ Minor issues to fix
• Below 70: 🔴 Major corrections needed

**Common Issues & Solutions:**
• **Missing Fields** → Complete all mandatory information
• **Wrong Categories** → Use ONDC standard categories
• **Poor Images** → High-resolution product photos required
• **API Timeouts** → Check network connectivity
• **Authentication Errors** → Verify API credentials

**Our Track Record:**
• 95% success rate after implementing fixes
• Average compliance score: 87/100
• Issue resolution time: < 30 minutes

Ready to run a compliance check on your setup?`;

    case 'api':
      return `🔧 **Complete API Testing Suite**

**Test Coverage Areas:**
• **Search & Discovery APIs** - Product search functionality
• **Catalog Management APIs** - Product listing operations
• **Order Processing APIs** - Purchase flow validation
• **Payment Integration APIs** - Transaction processing
• **Logistics APIs** - Delivery and tracking

**Testing Environments:**
• **🏖️ Sandbox** - Safe testing environment (recommended)
• **🏭 Production** - Live environment (after approval)

**Performance Benchmarks:**
• Response Time: < 2 seconds
• Success Rate: > 99%
• Uptime: 99.9% SLA
• Error Rate: < 1%

**API Testing Features:**
• **Automated Test Scripts** - Comprehensive coverage
• **Real-time Monitoring** - Live performance metrics
• **Error Diagnostics** - Detailed failure analysis
• **Load Testing** - Performance under stress
• **Security Testing** - Vulnerability assessments

**Integration Support:**
• Step-by-step API documentation
• Code samples in multiple languages
• Webhook configuration
• Error handling best practices

Need help with a specific API endpoint or troubleshooting integration issues?`;

    case 'pricing':
      return `💰 **Transparent Pricing Structure**

**Our Platform Pricing:**
• **Basic Plan**: ₹12,000 (up to 500 products)
• **Professional Plan**: ₹18,000 (up to 2000 products)
• **Enterprise Plan**: ₹25,000 (unlimited products)

**What You Save:**
• **Traditional Development**: ₹85K - ₹130K
• **Time Savings**: 4-6 weeks → 2-3 hours
• **Maintenance Costs**: Significantly reduced
• **Update Costs**: Included in subscription

**Pricing Includes:**
• ✅ Complete ONDC onboarding
• ✅ AI document processing
• ✅ Catalog generation
• ✅ Compliance validation
• ✅ API testing suite
• ✅ 6 months support
• ✅ Training and documentation

**ROI Calculation:**
• Average business recovers costs in 30-60 days
• Increased sales through ONDC network access
• Reduced operational overhead
• Faster time-to-market

All prices are one-time fees with no hidden charges. Need a custom quote?`;

    case 'time':
      return `⏰ **Realistic Timeline Expectations**

**Traditional ONDC Onboarding:**
• Business analysis: 1-2 weeks
• Document collection: 1 week
• Catalog creation: 2-3 weeks
• API integration: 2-3 weeks
• Testing & validation: 1 week
• **Total: 4-6 weeks**

**Our AI-Powered Approach:**
• Document upload & processing: 30 minutes
• Catalog generation: 1-2 hours
• Compliance validation: 30 minutes
• API testing: 1 hour
• Final review & launch: 30 minutes
• **Total: 2-3 hours**

**Time-Saving Breakdown:**
• **Document Processing**: 95% faster with AI OCR
• **Catalog Creation**: 90% faster with automation
• **Compliance Checks**: 80% faster with intelligent validation
• **API Integration**: 70% faster with guided testing

**Factors Affecting Timeline:**
• Document quality and completeness
• Product catalog size
• Technical complexity
• Business type and requirements

Most businesses complete the entire process within a single day!`;

    case 'features':
      return `🚀 **Platform Capabilities Overview**

**Core AI Features:**
• **🧠 Intelligent OCR** - 90%+ accuracy document processing
• **👁️ Computer Vision** - Automatic product categorization
• **📝 Smart Generation** - AI-written product descriptions
• **✅ Auto-Validation** - Real-time compliance checking
• **🔧 API Testing** - Comprehensive integration testing

**Business Benefits:**
• **📈 80% Automation** - Reduce manual work significantly
• **🎯 95% Accuracy** - Minimize errors and rework
• **⚡ 70% Time Savings** - Complete onboarding in hours, not weeks
• **💰 Cost Reduction** - Save ₹60K-100K vs. traditional methods

**Technical Excellence:**
• **🔒 Enterprise Security** - End-to-end encryption, GDPR compliant
• **📊 Real-time Analytics** - Performance monitoring and insights
• **🌐 Multi-language Support** - Local language processing
• **📱 Responsive Design** - Works on all devices
• **⚡ Sub-1s Response Times** - Optimized performance

**Integration Capabilities:**
• **🔌 API-First Design** - RESTful APIs for all functions
• **📋 Webhook Support** - Real-time notifications
• **🔄 Auto-sync** - Keep data synchronized
• **📊 Export Options** - Multiple format support

**Support & Training:**
• **💬 24/7 AI Assistant** - Always available help
• **📚 Comprehensive Docs** - Step-by-step guides
• **🎥 Video Tutorials** - Visual learning aids
• **👥 Community Support** - Peer learning and support

Which feature would you like to explore in more detail?`;

    case 'ondc':
      return `🌐 **Understanding ONDC (Open Network for Digital Commerce)**

**What is ONDC?**
ONDC is India's revolutionary open e-commerce network, launched by the Government of India to democratize digital commerce. It creates a level playing field where any buyer can discover and purchase from any seller through any participating app.

**Key Principles:**
• **🔓 Open Access** - No platform monopolies
• **🤝 Interoperability** - Apps work together seamlessly
• **🎯 Fair Competition** - Equal opportunity for all businesses
• **📈 Economic Growth** - Boosts MSME participation

**How ONDC Works:**
1. **Unified Network** - Single digital marketplace for all
2. **Standard Protocols** - Common APIs and data formats
3. **Multi-App Access** - Buy from any seller on any app
4. **Transparent Pricing** - No hidden commissions

**Benefits for Businesses:**
• **📊 Increased Visibility** - Access millions of potential customers
• **💰 Reduced Costs** - No platform-specific development needed
• **🎯 Direct Customer Connection** - Own your customer relationships
• **📈 Growth Opportunities** - Tap into new markets easily

**Benefits for Consumers:**
• **🛒 More Choices** - Access all sellers in one place
• **💸 Better Prices** - Increased competition drives down costs
• **⭐ Quality Assurance** - Standardized quality requirements
• **🚚 Reliable Delivery** - Integrated logistics network

**Network Statistics:**
• **50M+ Products** - Vast catalog variety
• **10K+ Sellers** - Growing business community
• **100+ Apps** - Multiple buying platforms
• **99.9% Uptime** - Reliable infrastructure

Our platform makes ONDC onboarding effortless, so you can focus on growing your business rather than technical complexities.`;

    case 'help':
      return `🆘 **ONDC Support Center - Here to Help!**

**Quick Solutions for Common Issues:**

**📄 Document Upload Problems:**
• **Large files** → Compress or split into smaller chunks (<10MB)
• **Wrong format** → Convert to PDF/JPG/PNG
• **Poor quality** → Ensure good lighting, clear text
• **OCR failures** → Use higher resolution (300+ DPI)

**📦 Catalog Generation Issues:**
• **Wrong categories** → Add descriptive keywords in descriptions
• **Poor images** → Use high-resolution photos (500x500px minimum)
• **Bulk failures** → Process in smaller batches (50-100 items)
• **Missing descriptions** → Provide detailed product information

**✅ Compliance Check Problems:**
• **Low scores** → Complete all mandatory fields
• **API errors** → Verify endpoint URLs and authentication
• **Data format issues** → Use correct ONDC schema
• **Timeout errors** → Check network connectivity

**🔧 API Integration Challenges:**
• **Authentication failures** → Regenerate API keys
• **Rate limiting** → Implement request throttling
• **Webhook issues** → Verify endpoint URLs and security
• **Data validation errors** → Check payload structure

**🚀 Getting Started Help:**
• **First time users** → Follow the guided setup wizard
• **Document guidance** → Check our document checklist
• **Video tutorials** → Access our comprehensive video library
• **Live support** → Connect with our technical team

**📞 Contact Options:**
• **💬 AI Assistant** - 24/7 intelligent support
• **📧 Email Support** - response within 4 hours
• **📱 Phone Support** - business hours
• **👥 Community Forum** - peer-to-peer support

**📚 Additional Resources:**
• **Knowledge Base** - Comprehensive guides and FAQs
• **API Documentation** - Technical integration details
• **Best Practices** - Optimization tips and tricks
• **Case Studies** - Success stories from other businesses

What specific issue are you facing? I'll provide targeted solutions!`;

    default:
      // Context-aware general response
      const conversationLength = conversationHistory.length;
      const isNewUser = conversationLength <= 2;

      if (isNewUser) {
        return `🤖 **Hello! I'm your ONDC AI Assistant**

I'm here to help you successfully onboard to the ONDC network. I have deep knowledge about:

**🚀 Onboarding Process** - Step-by-step guidance
**📄 Document Requirements** - What you need and how to prepare
**📦 Catalog Generation** - AI-powered product listing creation
**✅ Compliance Validation** - ONDC requirement verification
**🔧 API Integration** - Technical setup and testing
**🆘 Troubleshooting** - Solutions for common issues

**Quick Start Options:**
• Tell me about your business type (retail, food, services, etc.)
• Ask about document requirements
• Learn about the onboarding timeline
• Get pricing information

What would you like to know about ONDC or our platform?`;
      } else {
        return `🤖 **How can I assist you further?**

Based on our conversation, I can help with:
• **Specific onboarding steps** you're working on
• **Detailed troubleshooting** for any issues encountered
• **Best practices** for optimal results
• **Advanced features** and optimization tips
• **Integration guidance** for complex setups

Feel free to ask about any aspect of the ONDC onboarding process, technical requirements, or platform features. I'm here to ensure your success!`;
      }
  }
}

router.post('/ai-assistant', async (req: Request, res: Response) => {
  try {
    const { messages }: AIRequest = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid request: messages array required'
      });
    }

    const lastUserMessage = messages[messages.length - 1];
    if (lastUserMessage.role !== 'user') {
      return res.status(400).json({
        success: false,
        message: 'Last message must be from user'
      });
    }

    // Use OpenAI for intelligent responses
    const aiResponse = await callOpenAI(messages);

    // Generate contextual suggestions based on the conversation
    const suggestions = generateSuggestions(messages, aiResponse);

    res.json({
      success: true,
      message: aiResponse,
      suggestions: suggestions
    });

  } catch (error) {
    console.error('AI Assistant error:', error);
    res.status(500).json({
      success: false,
      message: 'Sorry, I encountered an error. Please try again.',
      suggestions: ["Try rephrasing your question", "Contact support", "Check documentation"]
    });
  }
});

// Function to generate contextual suggestions
function generateSuggestions(messages: Message[], aiResponse: string): string[] {
  const lastUserMessage = messages[messages.length - 1].content.toLowerCase();
  const response = aiResponse.toLowerCase();

  // Analyze conversation context to provide relevant suggestions
  const suggestions: string[] = [];

  // Getting started suggestions
  if (lastUserMessage.includes('start') || lastUserMessage.includes('begin') || messages.length <= 2) {
    suggestions.push("Upload business documents", "Generate product catalog", "Check compliance");
  }

  // Document-related suggestions
  if (lastUserMessage.includes('document') || lastUserMessage.includes('upload') ||
      response.includes('document') || response.includes('upload')) {
    suggestions.push("What documents do I need?", "Upload GST certificate", "Check document status");
  }

  // Catalog-related suggestions
  if (lastUserMessage.includes('catalog') || lastUserMessage.includes('product') ||
      response.includes('catalog') || response.includes('product')) {
    suggestions.push("Upload product images", "View catalog samples", "Bulk upload guide");
  }

  // Compliance-related suggestions
  if (lastUserMessage.includes('compliance') || lastUserMessage.includes('check') ||
      response.includes('compliance') || response.includes('validation')) {
    suggestions.push("Run compliance check", "Fix common issues", "View detailed report");
  }

  // API-related suggestions
  if (lastUserMessage.includes('api') || lastUserMessage.includes('test') ||
      response.includes('api') || response.includes('integration')) {
    suggestions.push("Run API tests", "Fix integration errors", "Production deployment");
  }

  // Help and troubleshooting
  if (lastUserMessage.includes('help') || lastUserMessage.includes('problem') ||
      lastUserMessage.includes('error') || lastUserMessage.includes('stuck')) {
    suggestions.push("Document upload help", "Catalog generation support", "API troubleshooting");
  }

  // Default suggestions if none match
  if (suggestions.length === 0) {
    suggestions.push("Getting started guide", "Document requirements", "Platform features");
  }

  // Ensure we have exactly 3 suggestions
  while (suggestions.length < 3) {
    const defaultSuggestions = [
      "Contact support",
      "View documentation",
      "Schedule consultation"
    ];
    const nextSuggestion = defaultSuggestions.find(s => !suggestions.includes(s));
    if (nextSuggestion) {
      suggestions.push(nextSuggestion);
    } else {
      break;
    }
  }

  return suggestions.slice(0, 3);
}

export default router;