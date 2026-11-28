export const catalogService = {
  async analyzeImages(images, authHeaders = {}) {
    try {
      const CHUNK_SIZE = 2; // Keep every HTTP request short (~6-15s) to prevent Vercel/Render 60s proxy cutoff on 10-50 image batches
      const total = images.length;
      const items = [];

      const runChunk = async (chunk, startIndex) => {
        const formData = new FormData();
        chunk.forEach((image) => {
          formData.append('images', image);
        });

        const response = await fetch('/api/products/analyze-batch', {
          method: 'POST',
          headers: {
            'X-User-Id': authHeaders['X-User-Id'] || 'anonymous'
          },
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Image analysis failed (${response.status})`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const chunkItems = [];
        let buffer = '';

        const handleLine = (rawLine) => {
          if (!rawLine || !rawLine.trim()) return;
          try {
            const data = JSON.parse(rawLine);
            if (data.item) {
              const globalId = startIndex + chunkItems.length + 1;
              chunkItems.push({ ...data.item, id: globalId });
              if (authHeaders.onProgress) {
                const overallProgress = Math.round(((startIndex + chunkItems.length) / total) * 100);
                authHeaders.onProgress(Math.min(100, overallProgress));
              }
            }
          } catch (e) {
            console.warn('Failed to parse stream line', e);
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          let newlineIndex;
          while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, newlineIndex);
            buffer = buffer.slice(newlineIndex + 1);
            handleLine(line);
          }
        }
        // Flush trailing NDJSON line if stream closed without final newline
        buffer += decoder.decode();
        handleLine(buffer);

        return chunkItems;
      };

      for (let start = 0; start < total; start += CHUNK_SIZE) {
        const chunk = images.slice(start, start + CHUNK_SIZE);
        let chunkItems = [];
        try {
          chunkItems = await runChunk(chunk, start);
        } catch (err) {
          console.warn(`Batch chunk ${start}-${start + chunk.length} failed, retrying individually:`, err);
        }

        // If any items in the chunk were dropped, retry missing images 1-by-1 so none are lost
        if (chunkItems.length < chunk.length) {
          for (let offset = chunkItems.length; offset < chunk.length; offset++) {
            try {
              const singleItems = await runChunk([chunk[offset]], start + offset);
              chunkItems.push(...singleItems);
            } catch (singleErr) {
              console.warn(`Single retry failed for image ${start + offset + 1}:`, singleErr);
              const file = chunk[offset];
              const cleanName = (file?.name || `Product ${start + offset + 1}`)
                .replace(/\.[^/.]+$/, '')
                .replace(/[_-]+/g, ' ')
                .trim();
              chunkItems.push({
                id: start + offset + 1,
                name: cleanName || `Retail Product ${start + offset + 1}`,
                price: '',
                color: '',
                brand: '',
                other: '',
                category: 'General',
                subcategory: 'General',
                taxonomyCode: 'nic2004:52110',
                ondcDomain: 'ONDC:RET10',
                confidence: 0.5,
                detections: [],
                detectedObjects: [],
              });
            }
          }
        }

        items.push(...chunkItems);
      }

      return {
        success: true,
        items
      };
    } catch (error) {
      console.error('Analyze images error:', error);
      return {
        success: false,
        error: error.message || 'Failed to analyze images'
      };
    }
  },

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
        throw new Error('Catalog generation failed');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        let newlineIndex;
        
        while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);
          
          if (line.trim()) {
            try {
              const data = JSON.parse(line);
              if (data.progress && authHeaders.onProgress) {
                authHeaders.onProgress(data.progress);
              }
              if (data.type === 'result') {
                finalResult = data;
              }
            } catch (e) {
              console.warn('Failed to parse stream line', e);
            }
          }
        }
      }

      return {
        success: true,
        products: finalResult?.products || [],
        summary: finalResult?.summary || {
          totalProducts: finalResult?.products?.length || 0,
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
