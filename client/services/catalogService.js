export const catalogService = {
  async generateProductCatalog(images, businessInfo, authHeaders = {}) {
    try {
      const formData = new FormData();
      
      // Append all images
      images.forEach((image, index) => {
        formData.append('images', image);
      });
      
      // Append business description (contains product details)
      formData.append('description', businessInfo.description || '');
      // Set target count to exactly match image count (10 products for 10 images)
      formData.append('targetCount', images.length.toString());

      const response = await fetch('/api/products/generate', {
        method: 'POST',
        headers: {
          'X-User-Id': authHeaders['X-User-Id'] || 'anonymous'
        },
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Catalog generation failed');
      }

      const result = await response.json();
      return {
        success: true,
        products: result.products || [],
        summary: result.summary || {
          totalProducts: result.products?.length || 0,
          categories: [],
          estimatedValue: 0,
          averagePrice: 0,
        },
      };
    } catch (error) {
      console.error('Catalog service error:', error);
      return {
        success: false,
        error: error.message || 'Failed to generate catalog',
        products: [],
        summary: {
          totalProducts: 0,
          categories: [],
          estimatedValue: 0,
          averagePrice: 0,
        },
      };
    }
  },

  async exportCatalog(products, format = 'json', authHeaders = {}) {
    try {
      // ALWAYS fetch fresh data from database to avoid stale exports
      // This ensures we get the latest products after regeneration
      const headers = {
        'X-User-Id': authHeaders['X-User-Id'] || 'anonymous',
        'Content-Type': 'application/json',
        ...authHeaders
      };

      console.log('Fetching fresh products from database for export...');

      const response = await fetch('/api/products', {
        headers: headers,
      });

      console.log('Products API response status:', response.status);

      let productsToExport = [];
      if (response.ok) {
        const result = await response.json();
        console.log('Products API response:', result);
        // API returns array directly, not wrapped in object
        productsToExport = Array.isArray(result) ? result : [];
        console.log('Products fetched from database:', productsToExport.length);
      } else {
        const errorText = await response.text();
        console.error('Products API error:', response.status, errorText);
        throw new Error(`Database fetch failed (${response.status}): ${errorText}`);
      }

      // Validate we have products to export
      if (productsToExport.length === 0) {
        throw new Error('No products available for export. Please generate a catalog first.');
      }

      const ondcSchema = productsToExport.map(product => ({
        '@context': 'https://ondc.org/schema',
        id: product.id,
        descriptor: {
          name: product.name,
          code: product.sku,
          short_desc: product.description?.substring(0, 100) || '',
          long_desc: product.description || '',
          images: product.images || [],
        },
        price: {
          currency: 'INR',
          value: (product.price || 0).toString(),
          maximum_value: (product.mrp || product.price || 0).toString(),
        },
        category_id: product.taxonomy_code || product.taxonomyCode || 'nic2004:52110',
        fulfillment_id: 'F1',
        location_id: 'L1',
        quantity: {
          available: {
            count: product.stock_quantity || product.stockQuantity || 100,
          },
          maximum: {
            count: product.stock_quantity || product.stockQuantity || 100,
          },
        },
        tags: product.tags || [],
        ...(product.hsn && { hsn_code: product.hsn }),
        ...(product.weight && { weight: { value: product.weight.toString(), unit: 'gram' } }),
      }));

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(ondcSchema, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ondc-catalog-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      return {
        success: true,
        recordCount: productsToExport.length,
        filename: `ondc-catalog-${Date.now()}.${format}`,
      };
    } catch (error) {
      console.error('Export error:', error);
      return {
        success: false,
        error: error.message || 'Failed to export catalog',
        recordCount: 0,
      };
    }
  },
};
