/**
 * Pre-computes normalized SigLIP (Xenova/siglip-base-patch16-224 q8) text embeddings
 * for 110+ Indian ONDC MSME retail product categories into server/data/retailSiglipEmbeddings.json.
 * Loading only the vision encoder + precomputed JSON at runtime keeps server RSS ~240 MB.
 *
 * Run: node scripts/build-retail-embeddings.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../server/data/retailSiglipEmbeddings.json');

export const RETAIL_CATALOG = [
  // Cleaning & Household Plasticware
  { name: 'Floor Broom', prompt: 'floor sweeping broom', category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Spin Mop', prompt: 'floor cleaning mop', category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Dustpan', prompt: 'plastic dustpan scoop', category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Bath Mug', prompt: 'small plastic bath mug with side handle for pouring water', category: 'Home & Garden', subcategory: 'Bath Accessories', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Utility Bucket', prompt: 'large plastic water bucket with wire bail handle', category: 'Home & Garden', subcategory: 'Utility & Storage', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Laundry Basket', prompt: 'perforated plastic clothes laundry basket', category: 'Home & Garden', subcategory: 'Utility & Storage', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Garbage Dustbin', prompt: 'plastic garbage trash dustbin', category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Scrub Sponge Brush', prompt: 'dishwashing sponge or bathroom cleaning scrub brush', category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Storage Container', prompt: 'plastic airtight kitchen storage container box', category: 'Home & Garden', subcategory: 'Kitchen Storage', nic: 'nic2004:46411', domain: 'ONDC:RET16' },

  // Appliances & Electrical
  { name: 'Immersion Water Heater Rod', prompt: 'electric immersion rod water heater heating coil', category: 'Electronics & Appliances', subcategory: 'Water Heaters', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Electric Kettle', prompt: 'electric cordless water kettle', category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Mixer Grinder', prompt: 'kitchen mixer grinder juicer', category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Steam Iron', prompt: 'clothes pressing steam iron', category: 'Electronics & Appliances', subcategory: 'Home Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Hair Dryer', prompt: 'handheld electric hair dryer', category: 'Health & Personal Care', subcategory: 'Personal Care Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET13' },
  { name: 'Hair Trimmer', prompt: 'cordless electric beard hair trimmer clipper', category: 'Health & Personal Care', subcategory: 'Personal Care Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET13' },
  { name: 'Induction Cooktop', prompt: 'black electric induction cooktop stove', category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Bread Toaster', prompt: 'countertop bread toaster', category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Ceiling Fan', prompt: 'electric three blade ceiling fan', category: 'Electronics & Appliances', subcategory: 'Home Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Table Cooling Fan', prompt: 'portable electric table pedestal fan', category: 'Electronics & Appliances', subcategory: 'Home Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Extension Power Strip', prompt: 'multi-socket power strip extension board with cord', category: 'Electronics & Appliances', subcategory: 'Electrical Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'LED Light Bulb', prompt: 'white LED light bulb', category: 'Home & Garden', subcategory: 'Lighting', nic: 'nic2004:26401', domain: 'ONDC:RET16' },
  { name: 'Desk Table Lamp', prompt: 'study desk table lamp', category: 'Home & Garden', subcategory: 'Lighting', nic: 'nic2004:46411', domain: 'ONDC:RET16' },

  // Audio, Mobile & Computing
  { name: 'Wireless Headphones', prompt: 'over-ear wireless headphones', category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Wireless Earbuds', prompt: 'true wireless earbuds with charging case', category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Wired Earphones', prompt: 'wired in-ear earphones', category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Bluetooth Speaker', prompt: 'portable bluetooth speaker', category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'USB Wall Charger', prompt: 'compact USB wall charger power adapter brick with metal plug prongs', category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Power Bank', prompt: 'flat rectangular portable battery power bank', category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'USB Charging Cable', prompt: 'long coiled braided USB charging data cord wire', category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Smartphone', prompt: 'touchscreen smartphone mobile phone', category: 'Electronics & Appliances', subcategory: 'Mobiles', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Smartwatch', prompt: 'digital smartwatch fitness band', category: 'Electronics & Appliances', subcategory: 'Wearables', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Laptop', prompt: 'laptop notebook computer', category: 'Electronics & Appliances', subcategory: 'Computers', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Computer Mouse', prompt: 'computer mouse', category: 'Electronics & Appliances', subcategory: 'Computer Accessories', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Computer Keyboard', prompt: 'computer keyboard', category: 'Electronics & Appliances', subcategory: 'Computer Accessories', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Phone Stand Holder', prompt: 'mobile phone desk stand holder', category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Phone Back Cover Case', prompt: 'smartphone protective back cover case', category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },

  // Footwear
  { name: 'Flip Flop Slippers', prompt: 'flat slide slippers flip flops', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Running Shoes', prompt: 'athletic running sneakers sports shoes', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Casual Sneakers', prompt: 'casual canvas lace-up sneakers', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Formal Shoes', prompt: 'leather formal dress shoes', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Women Heeled Sandals', prompt: 'women heeled sandals footwear', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Ankle Boots', prompt: 'leather ankle boots footwear', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },

  // Beauty, Cosmetics & Health
  { name: 'Makeup Brush', prompt: 'fluffy cosmetic powder makeup brush', category: 'Health & Personal Care', subcategory: 'Personal Care & Beauty', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Hair Brush Comb', prompt: 'paddle hair brush comb', category: 'Health & Personal Care', subcategory: 'Personal Care & Beauty', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Lipstick', prompt: 'cosmetic lipstick tube', category: 'Health & Personal Care', subcategory: 'Personal Care & Beauty', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Compact Face Powder', prompt: 'makeup compact face powder eyeshadow palette', category: 'Health & Personal Care', subcategory: 'Personal Care & Beauty', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Face Cream Moisturizer', prompt: 'skincare moisturizer face cream jar', category: 'Health & Personal Care', subcategory: 'Skin Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Face Wash Tube', prompt: 'face wash cleanser sunscreen squeeze tube', category: 'Health & Personal Care', subcategory: 'Skin Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Serum Dropper Bottle', prompt: 'glass dropper bottle skincare serum oil', category: 'Health & Personal Care', subcategory: 'Skin Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Perfume Bottle', prompt: 'glass perfume fragrance spray bottle', category: 'Health & Personal Care', subcategory: 'Fragrances', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Shampoo Conditioner Bottle', prompt: 'plastic bottle hair shampoo lotion dispenser', category: 'Health & Personal Care', subcategory: 'Hair Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Herbal Medicine Bottle', prompt: 'ayurvedic syrup bottle or supplement medicine bottle', category: 'Health & Personal Care', subcategory: 'Wellness & Medicine', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Soap Bar', prompt: 'bath soap bar cake', category: 'Health & Personal Care', subcategory: 'Bath & Body', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Toothbrush', prompt: 'oral care toothbrush', category: 'Health & Personal Care', subcategory: 'Oral Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },

  // Kitchen & Drinkware
  { name: 'Water Bottle', prompt: 'steel or plastic drinking water bottle', category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Thermos Flask', prompt: 'stainless steel insulated vacuum flask', category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Coffee Mug', prompt: 'ceramic coffee drinking mug cup', category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Lunch Box Tiffin', prompt: 'stainless steel or plastic lunch box tiffin', category: 'Home & Garden', subcategory: 'Kitchen Storage', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Pressure Cooker', prompt: 'stainless steel pressure cooker pot', category: 'Home & Garden', subcategory: 'Cookware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Frying Pan', prompt: 'non-stick cooking frying pan skillet', category: 'Home & Garden', subcategory: 'Cookware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Kitchen Knife', prompt: 'kitchen chef cutting knife', category: 'Home & Garden', subcategory: 'Cutlery', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Kitchen Spatula', prompt: 'kitchen cooking spatula turner', category: 'Home & Garden', subcategory: 'Kitchen Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Potato Masher', prompt: 'kitchen potato masher utensil', category: 'Home & Garden', subcategory: 'Kitchen Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Dinner Plate Bowl', prompt: 'ceramic or steel dining plate bowl', category: 'Home & Garden', subcategory: 'Tableware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Chopping Board', prompt: 'wooden or plastic kitchen cutting chopping board', category: 'Home & Garden', subcategory: 'Kitchen Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },

  // Fashion Apparel, Bags & Accessories
  { name: 'T-Shirt', prompt: 'cotton t-shirt top', category: 'Fashion & Lifestyle', subcategory: 'Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Casual Shirt', prompt: 'collared button-down shirt', category: 'Fashion & Lifestyle', subcategory: 'Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Kurta', prompt: 'Indian ethnic cotton kurta', category: 'Fashion & Lifestyle', subcategory: 'Ethnic Wear', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Saree', prompt: 'Indian silk or cotton saree', category: 'Fashion & Lifestyle', subcategory: 'Ethnic Wear', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Jeans Trousers', prompt: 'denim jeans trousers pants', category: 'Fashion & Lifestyle', subcategory: 'Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Hoodie Jacket', prompt: 'hooded sweatshirt winter jacket', category: 'Fashion & Lifestyle', subcategory: 'Winter Wear', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Backpack', prompt: 'travel or school backpack bag', category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
  { name: 'Handbag Tote', prompt: 'women handbag purse tote bag', category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
  { name: 'Travel Suitcase', prompt: 'hardshell rolling travel luggage suitcase', category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
  { name: 'Leather Wallet', prompt: 'leather pocket wallet', category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Wrist Watch', prompt: 'analog wristwatch on strap', category: 'Fashion & Lifestyle', subcategory: 'Watches', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Sunglasses', prompt: 'framed sunglasses', category: 'Fashion & Lifestyle', subcategory: 'Eyewear', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Baseball Cap', prompt: 'fabric baseball cap hat', category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Umbrella', prompt: 'folding rain umbrella', category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },

  // Grocery, Food & Beverages
  { name: 'Tea Coffee Pack', prompt: 'packaged tea leaves or coffee jar', category: 'Food & Beverages', subcategory: 'Beverages', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Cooking Oil Bottle', prompt: 'cooking oil bottle or ghee jar', category: 'Food & Beverages', subcategory: 'Cooking Essentials', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Spices Masala Box', prompt: 'spice masala packet or box', category: 'Food & Beverages', subcategory: 'Spices & Condiments', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Honey Jar', prompt: 'glass jar of honey', category: 'Food & Beverages', subcategory: 'Spread & Sweeteners', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Snacks Biscuits Pack', prompt: 'chips biscuits cookies snack pack', category: 'Food & Beverages', subcategory: 'Snacks & Bakery', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Dry Fruits Nuts Pack', prompt: 'almonds cashews dry fruits packet', category: 'Food & Beverages', subcategory: 'Dry Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Rice Grains Bag', prompt: 'bag of rice pulses grains flour', category: 'Food & Beverages', subcategory: 'Staples', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Chocolate Candy Bar', prompt: 'wrapped chocolate bar candy', category: 'Food & Beverages', subcategory: 'Confectionery', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
  { name: 'Soft Drink Juice Bottle', prompt: 'beverage juice or soda drink bottle can', category: 'Food & Beverages', subcategory: 'Beverages', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Fresh Fruit', prompt: 'fresh apple banana mango orange grapes', category: 'Food & Beverages', subcategory: 'Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
  { name: 'Fresh Vegetable', prompt: 'fresh vegetables tomato potato onion broccoli', category: 'Food & Beverages', subcategory: 'Vegetables', nic: 'nic2004:55201', domain: 'ONDC:RET10' },

  // Home Furnishing, Furniture & Decor
  { name: 'Cotton Towel', prompt: 'folded cotton bath towel', category: 'Home & Garden', subcategory: 'Bath Linen', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Bedsheet Pillow Set', prompt: 'printed bedsheet cushion pillow set', category: 'Home & Garden', subcategory: 'Bedding', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Chair', prompt: 'office or wooden chair', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Indoor Potted Plant', prompt: 'potted green indoor plant', category: 'Home & Garden', subcategory: 'Garden & Plants', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Flower Vase Decor', prompt: 'decorative ceramic flower vase', category: 'Home & Garden', subcategory: 'Home Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Wall Clock', prompt: 'round wall clock', category: 'Home & Garden', subcategory: 'Home Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Scented Candle', prompt: 'jar scented candle', category: 'Home & Garden', subcategory: 'Home Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },

  // Sports, Books, Art, Toys, Auto & Pets
  { name: 'Cricket Bat', prompt: 'wooden cricket bat', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Badminton Racket', prompt: 'badminton or tennis racket', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Sports Ball', prompt: 'football soccer ball basketball', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Yoga Mat', prompt: 'rolled yoga exercise mat', category: 'Sports & Fitness', subcategory: 'Fitness Accessories', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Gym Dumbbell', prompt: 'gym fitness dumbbell weight', category: 'Sports & Fitness', subcategory: 'Fitness Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Notebook Pens Set', prompt: 'spiral notebook diary pen stationery', category: 'Books & Media', subcategory: 'Books & Stationery', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
  { name: 'Printed Book', prompt: 'hardcover or paperback book', category: 'Books & Media', subcategory: 'Books', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
  { name: 'Artist Paintbrush', prompt: 'thin artist watercolor paintbrush', category: 'Books & Media', subcategory: 'Art Supplies', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
  { name: 'Kids Toy', prompt: 'children plush teddy bear or building blocks toy', category: 'Toys & Games', subcategory: 'Toys', nic: 'nic2004:32401', domain: 'ONDC:RET16' },
  { name: 'Motorcycle Helmet', prompt: 'two-wheeler motorcycle riding helmet', category: 'Automotive', subcategory: 'Riding Gear', nic: 'nic2004:29301', domain: 'ONDC:RET14' },
  { name: 'Hardware Hand Tool', prompt: 'hardware hand tool screwdriver wrench pliers', category: 'Home & Garden', subcategory: 'Hardware & Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Pet Food Collar', prompt: 'pet dog cat food bag or collar toy', category: 'Pet Supplies', subcategory: 'Pet Care', nic: 'nic2004:47990', domain: 'ONDC:RET10' },
];

async function main() {
  const MODEL_ID = 'Xenova/siglip-base-patch16-224';
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
  const textModel = await SiglipTextModel.from_pretrained(MODEL_ID, { dtype: 'q8' });

  const texts = RETAIL_CATALOG.map(r => r.prompt);
  const textInputs = tokenizer(texts, { padding: 'max_length', truncation: true });
  const { pooler_output: textOut } = await textModel(textInputs);
  const dim = textOut.dims[1];
  const data = textOut.data;

  const items = RETAIL_CATALOG.map((item, i) => {
    let sq = 0;
    const vec = [];
    for (let j = 0; j < dim; j++) {
      const v = data[i * dim + j];
      vec.push(v);
      sq += v * v;
    }
    const inv = 1 / Math.sqrt(sq);
    const rounded = vec.map(v => Math.round((v * inv) * 10000) / 10000);
    return {
      name: item.name,
      category: item.category,
      subcategory: item.subcategory,
      nic: item.nic,
      domain: item.domain,
      emb: rounded,
    };
  });

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify({ model: MODEL_ID, dim, items }));
  console.log(`Generated ${OUT_PATH}: ${items.length} retail categories (${Math.round(fs.statSync(OUT_PATH).size / 1024)} KB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
