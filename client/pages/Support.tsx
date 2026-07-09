import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  MessageCircle,
  Phone,
  Mail,
  HelpCircle,
  Book,
  Video,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  Search,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Download,
  PlayCircle
} from 'lucide-react';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const Support: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);

  const faqs: FAQ[] = [
    {
      id: '1',
      question: 'How do I start the ONDC onboarding process?',
      answer: 'Click the "Start Onboarding" button on the dashboard or navbar, then follow our 12-step guided process. Our AI engine will assist you through Business Documents extraction, Product Catalog generation, Compliance Checks, and API Testing.',
      category: 'onboarding'
    },
    {
      id: '2',
      question: 'What documents do I need for business verification?',
      answer: 'You need: GST certificate, PAN card, Business registration certificate, Bank statements (last 3 months), Address proof, and Authorization letter (if applicable). All documents should be clear, recent copies.',
      category: 'documents'
    },
    {
      id: '3',
      question: 'How long does the verification process take?',
      answer: 'With our AI-powered OCR technology, document verification and data extraction are nearly instant. Catalog generation and compliance checks also take just minutes, allowing you to go live on the ONDC network the very same day.',
      category: 'timeline'
    },
    {
      id: '4',
      question: 'What if my compliance check fails?',
      answer: 'Don\'t worry! Our system will show you exactly what needs to be fixed. Most issues can be resolved automatically with our "Auto-fix" feature. For manual fixes, we provide detailed guidance.',
      category: 'troubleshooting'
    },
    {
      id: '5',
      question: 'How do I integrate with ONDC APIs?',
      answer: 'Our API Testing environment guides you through the entire integration process in Step 10. You will be able to test real ONDC JSON payloads for Search, Select, Initialize, and Confirm workflows right from your dashboard.',
      category: 'api'
    },
    {
      id: '6',
      question: 'Can I edit my product catalog after submission?',
      answer: 'Yes, you can edit your product catalog anytime from the Product Catalog page. Changes are automatically synced with the ONDC network and reflected in real-time.',
      category: 'products'
    },
    {
      id: '7',
      question: 'What are the fees for ONDC onboarding?',
      answer: 'Basic onboarding is free for the first 100 products. Professional plan (₹999/month) includes unlimited products, priority support, and advanced analytics.',
      category: 'billing'
    },
    {
      id: '8',
      question: 'How secure is my business data?',
      answer: 'We use 256-bit encryption, ISO 27001 certified data centers, and comply with GDPR. Your data is never shared without explicit consent. View our Privacy Policy for complete details.',
      category: 'security'
    }
  ];

  const categories = [
    { id: 'all', name: 'All Topics', count: faqs.length },
    { id: 'onboarding', name: 'Getting Started', count: faqs.filter(f => f.category === 'onboarding').length },
    { id: 'documents', name: 'Document Verification', count: faqs.filter(f => f.category === 'documents').length },
    { id: 'api', name: 'API Integration', count: faqs.filter(f => f.category === 'api').length },
    { id: 'products', name: 'Product Management', count: faqs.filter(f => f.category === 'products').length },
    { id: 'billing', name: 'Billing & Plans', count: faqs.filter(f => f.category === 'billing').length },
    { id: 'troubleshooting', name: 'Troubleshooting', count: faqs.filter(f => f.category === 'troubleshooting').length }
  ];

  const filteredFAQs = faqs.filter(faq => {
    const matchesSearch = faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const toggleFAQ = (id: string) => {
    setExpandedFAQ(expandedFAQ === id ? null : id);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 hover:bg-white/30 dark:bg-gray-800/60 transition-all duration-300 text-gray-700 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Support Center
          </h1>
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        {/* Quick Contact Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-6 hover:bg-white/30 dark:bg-gray-800/60 transition-all duration-300">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-blue-500 text-white">
                <MessageCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Live Chat</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Get instant help</p>
              </div>
            </div>
            <p className="text-gray-700 dark:text-gray-300 text-sm mb-4">Chat with our support team in real-time. Available 24/7 for urgent issues.</p>
            <button className="w-full px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-all duration-300">
              Start Chat
            </button>
          </div>

          <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-6 hover:bg-white/30 dark:bg-gray-800/60 transition-all duration-300">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-green-500 text-white">
                <Phone className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Phone Support</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Call us directly</p>
              </div>
            </div>
            <p className="text-gray-700 dark:text-gray-300 text-sm mb-4">
              <strong>0213456890</strong><br />
              Mon-Sat: 9 AM - 8 PM IST
            </p>
            <button className="w-full px-4 py-2 bg-green-500 text-white rounded-xl hover:bg-green-600 transition-all duration-300">
              Call Now
            </button>
          </div>

          <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-6 hover:bg-white/30 dark:bg-gray-800/60 transition-all duration-300">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-purple-500 text-white">
                <Mail className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Email Support</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Detailed assistance</p>
              </div>
            </div>
            <p className="text-gray-700 dark:text-gray-300 text-sm mb-4">
              <strong>ondcsupport@gmail.com</strong><br />
              Response within 4 hours
            </p>
            <button className="w-full px-4 py-2 bg-purple-500 text-white rounded-xl hover:bg-purple-600 transition-all duration-300">
              Send Email
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Resources Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-6 mb-6">
              <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-4">Quick Resources</h3>
              <div className="space-y-3">
                <a href="#" className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/20 dark:bg-gray-800/40 transition-all duration-300 group">
                  <Book className="w-5 h-5 text-blue-500 group-hover:text-blue-600" />
                  <div>
                    <div className="font-medium text-gray-800 dark:text-gray-100">User Guide</div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Complete documentation</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
                </a>

                <a href="#" className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/20 dark:bg-gray-800/40 transition-all duration-300 group">
                  <Video className="w-5 h-5 text-green-500 group-hover:text-green-600" />
                  <div>
                    <div className="font-medium text-gray-800 dark:text-gray-100">Video Tutorials</div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Step-by-step guides</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
                </a>

                <a href="#" className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/20 dark:bg-gray-800/40 transition-all duration-300 group">
                  <FileText className="w-5 h-5 text-purple-500 group-hover:text-purple-600" />
                  <div>
                    <div className="font-medium text-gray-800 dark:text-gray-100">API Documentation</div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Technical reference</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
                </a>

                <a href="#" className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/20 dark:bg-gray-800/40 transition-all duration-300 group">
                  <Download className="w-5 h-5 text-orange-500 group-hover:text-orange-600" />
                  <div>
                    <div className="font-medium text-gray-800 dark:text-gray-100">Sample Files</div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Templates & examples</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
                </a>
              </div>
            </div>

            {/* System Status */}
            <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-6">
              <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                System Status
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">ONDC API</span>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-xs text-green-600">Operational</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">Document Processing</span>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-xs text-green-600">Operational</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">Compliance Checker</span>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                    <span className="text-xs text-yellow-600">Maintenance</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">Analytics</span>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-xs text-green-600">Operational</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-xl">
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-xs font-medium text-yellow-800">Scheduled Maintenance</div>
                    <div className="text-xs text-yellow-700">Sundays, 2:00-4:00 AM IST</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* FAQ Section */}
            <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-8">
              <div className="flex items-center gap-3 mb-6">
                <HelpCircle className="w-6 h-6 text-blue-500" />
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Frequently Asked Questions</h2>
              </div>

              {/* Search and Filter */}
              <div className="mb-6">
                <div className="relative mb-4">
                  <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search for answers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/30 dark:bg-gray-800/60 backdrop-blur-md border border-white/30 dark:border-gray-700/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {categories.map(category => (
                    <button
                      key={category.id}
                      onClick={() => setSelectedCategory(category.id)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${selectedCategory === category.id
                          ? 'bg-blue-500 text-white shadow-lg'
                          : 'bg-white/30 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:bg-white/40 dark:hover:bg-gray-700/60'
                        }`}
                    >
                      {category.name} ({category.count})
                    </button>
                  ))}
                </div>
              </div>

              {/* FAQ List */}
              <div className="space-y-4">
                {filteredFAQs.length > 0 ? (
                  filteredFAQs.map((faq) => (
                    <div
                      key={faq.id}
                      className="bg-white/30 dark:bg-gray-800/60 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-xl overflow-hidden"
                    >
                      <button
                        onClick={() => toggleFAQ(faq.id)}
                        className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-white/40 dark:hover:bg-gray-700/60 transition-all duration-300"
                      >
                        <span className="font-medium text-gray-800 dark:text-gray-100">{faq.question}</span>
                        {expandedFAQ === faq.id ? (
                          <ChevronUp className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                        )}
                      </button>

                      {expandedFAQ === faq.id && (
                        <div className="px-6 pb-4">
                          <div className="pt-2 border-t border-white/30 dark:border-gray-700/50">
                            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{faq.answer}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-600 dark:text-gray-400 mb-2">No results found</h3>
                    <p className="text-gray-500">Try adjusting your search or category filter.</p>
                  </div>
                )}
              </div>

              {/* Still Need Help */}
              <div className="mt-8 p-6 bg-[#eff6ff] dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 rounded-xl">
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-2">Still need help?</h3>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  Can't find what you're looking for? Our support team is here to help you every step of the way.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button className="px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-all duration-300">
                    Contact Support
                  </button>
                  <button className="px-4 py-2 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-all duration-300">
                    Schedule Call
                  </button>
                </div>
              </div>
            </div>

            {/* Popular Tutorials */}
            <div className="bg-white/20 dark:bg-gray-800/40 backdrop-blur-md border border-white/30 dark:border-gray-700/50 rounded-2xl p-8 mt-6">
              <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-6 flex items-center gap-2">
                <PlayCircle className="w-5 h-5 text-green-500" />
                Popular Tutorials
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { title: 'Getting Started with ONDC', duration: '5 min', views: '2.3K' },
                  { title: 'Document Upload & Verification', duration: '8 min', views: '1.8K' },
                  { title: 'Product Catalog Management', duration: '12 min', views: '1.5K' },
                  { title: 'API Integration Basics', duration: '15 min', views: '1.2K' }
                ].map((tutorial, index) => (
                  <div key={index} className="flex items-center gap-4 p-4 rounded-xl bg-white/20 dark:bg-gray-800/40 hover:bg-white/30 dark:bg-gray-800/60 transition-all duration-300 cursor-pointer">
                    <div className="w-12 h-12 bg-[#22c55e] rounded-xl flex items-center justify-center">
                      <PlayCircle className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-800 dark:text-gray-100">{tutorial.title}</h4>
                      <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                        <span>{tutorial.duration}</span>
                        <span>•</span>
                        <span>{tutorial.views} views</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Support;