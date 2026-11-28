/**
 * Pre-computes normalized SigLIP (Xenova/siglip-base-patch16-224 q8) multi-template
 * text embeddings for 165+ Indian ONDC MSME retail product categories into
 * server/data/retailSiglipEmbeddings.json.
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
  // Cleaning & Household Plasticware / Bath Utility
  { name: 'Floor Broom', prompt: 'floor sweeping broom with handle and bristles', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Spin Mop', prompt: 'floor cleaning mop bucket set', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Dustpan', prompt: 'plastic dustpan scoop with handle', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Bath Mug', prompt: 'small plastic bath mug pitcher with side handle', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Utility Bucket', prompt: 'large plastic water bucket pail with bail handle', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Laundry Basket', prompt: 'perforated plastic clothes laundry basket', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Garbage Dustbin', prompt: 'plastic garbage trash dustbin with lid', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Scrub Sponge Brush', prompt: 'dishwashing sponge or bathroom scrub brush', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Plastic Storage Container', prompt: 'plastic airtight kitchen storage container box', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },

  // Large & Small Home Appliances
  { name: 'Refrigerator Fridge', prompt: 'tall upright single door or double door refrigerator fridge appliance', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Washing Machine', prompt: 'front load or top load clothes washing machine home appliance', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Microwave Oven', prompt: 'countertop microwave oven with glass door and control panel', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Air Conditioner', prompt: 'wall mounted split air conditioner AC unit', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Water Purifier', prompt: 'wall mounted electric RO water purifier dispenser', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Immersion Water Heater Rod', prompt: 'handheld electric immersion coil water heater rod', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Electric Kettle', prompt: 'electric cordless water kettle', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Mixer Grinder', prompt: 'countertop kitchen mixer grinder with steel jar', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Steam Iron', prompt: 'handheld clothes pressing steam iron', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Hair Dryer', prompt: 'handheld electric hair dryer', category: 'Health & Personal Care', subcategory: 'Personal Hygiene & Hair Care', nic: 'nic2004:20222', domain: 'ONDC:RET13' },
  { name: 'Hair Trimmer', prompt: 'cordless electric beard hair trimmer clipper', category: 'Health & Personal Care', subcategory: 'Personal Hygiene & Hair Care', nic: 'nic2004:20222', domain: 'ONDC:RET13' },
  { name: 'Induction Cooktop', prompt: 'black glass single burner electric induction cooktop', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Bread Toaster', prompt: 'two slice pop-up bread toaster', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Ceiling Fan', prompt: 'electric three blade ceiling fan', category: 'Electronics & Appliances', subcategory: 'Electrical Equipment', nic: 'nic2004:27101', domain: 'ONDC:RET15' },
  { name: 'Table Cooling Fan', prompt: 'portable electric table pedestal cooling fan', category: 'Electronics & Appliances', subcategory: 'Electrical Equipment', nic: 'nic2004:27101', domain: 'ONDC:RET15' },
  { name: 'Extension Power Strip', prompt: 'multi-socket power strip extension board with cord', category: 'Electronics & Appliances', subcategory: 'Electrical Equipment', nic: 'nic2004:27101', domain: 'ONDC:RET15' },
  { name: 'LED Light Bulb', prompt: 'white LED light bulb', category: 'Electronics & Appliances', subcategory: 'Electrical Equipment', nic: 'nic2004:27101', domain: 'ONDC:RET15' },
  { name: 'Desk Table Lamp', prompt: 'adjustable study desk table lamp', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Vacuum Cleaner', prompt: 'portable home vacuum cleaner appliance', category: 'Electronics & Appliances', subcategory: 'Home & Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
  { name: 'Gas Stove Cooktop', prompt: 'stainless steel 2 burner or 3 burner kitchen gas stove', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },

  // Audio, Mobile, TV & Computing
  { name: 'Television TV', prompt: 'flat screen widescreen LED smart television TV', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Wireless Headphones', prompt: 'over-ear wireless bluetooth headphones', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Wireless Earbuds', prompt: 'true wireless earbuds in charging case', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Wired Earphones', prompt: 'wired in-ear earphones with cable', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Bluetooth Speaker', prompt: 'portable cylindrical wireless bluetooth speaker', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'USB Wall Charger', prompt: 'compact USB wall charger power adapter brick with metal plug prongs', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Power Bank', prompt: 'flat rectangular portable battery power bank', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'USB Charging Cable', prompt: 'coiled braided USB charging data cable wire', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Smartphone', prompt: 'touchscreen smartphone mobile phone', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Smartwatch', prompt: 'digital smartwatch fitness tracker band', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'DSLR Camera', prompt: 'digital camera with lens for photography', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Laptop', prompt: 'open laptop notebook computer', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Computer Monitor', prompt: 'desktop computer monitor display screen', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Computer Mouse', prompt: 'wireless or wired computer mouse', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Computer Keyboard', prompt: 'computer typing keyboard', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Printer Scanner', prompt: 'inkjet or laser office printer scanner', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'WiFi Router', prompt: 'wireless internet WiFi router with antennas', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'USB Flash Drive', prompt: 'USB thumb flash pen drive', category: 'Electronics & Appliances', subcategory: 'Computers & IT', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
  { name: 'Phone Stand Holder', prompt: 'mobile phone desk stand holder', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
  { name: 'Phone Back Cover Case', prompt: 'smartphone protective back cover case', category: 'Electronics & Appliances', subcategory: 'Mobiles & Audio/Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },

  // Footwear
  { name: 'Flip Flop Slippers', prompt: 'flat slide slippers flip flops chappal footwear', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Running Shoes', prompt: 'athletic running sports jogging shoe sneaker', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Casual Sneakers', prompt: 'casual canvas lace-up sneakers footwear', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Formal Shoes', prompt: 'men leather formal oxford dress shoes', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Women Heeled Sandals', prompt: 'women heeled sandals high heels footwear', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
  { name: 'Ankle Boots', prompt: 'leather ankle boots winter footwear', category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },

  // Beauty, Cosmetics & Personal Care
  { name: 'Makeup Brush', prompt: 'fluffy cosmetic foundation powder makeup brush', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Hair Brush Comb', prompt: 'paddle hair brush or hair styling comb', category: 'Health & Personal Care', subcategory: 'Personal Hygiene & Hair Care', nic: 'nic2004:20222', domain: 'ONDC:RET13' },
  { name: 'Lipstick', prompt: 'cosmetic lipstick stick tube', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Compact Face Powder', prompt: 'makeup compact face powder or eyeshadow palette', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Face Cream Moisturizer', prompt: 'skincare moisturizer face cream jar', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Face Wash Tube', prompt: 'face wash cleanser sunscreen squeeze tube', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Serum Dropper Bottle', prompt: 'glass dropper bottle skincare serum facial oil', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Perfume Bottle', prompt: 'glass perfume fragrance spray bottle', category: 'Health & Personal Care', subcategory: 'Cosmetics & Skincare', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
  { name: 'Shampoo Conditioner Bottle', prompt: 'plastic pump bottle hair shampoo conditioner lotion', category: 'Health & Personal Care', subcategory: 'Personal Hygiene & Hair Care', nic: 'nic2004:20222', domain: 'ONDC:RET13' },
  { name: 'Herbal Medicine Bottle', prompt: 'ayurvedic tonic bottle vitamin pills medicine', category: 'Health & Personal Care', subcategory: 'Medicines & Supplements', nic: 'nic2004:21001', domain: 'ONDC:RET18' },
  { name: 'Soap Bar', prompt: 'bathing soap bar cake', category: 'Health & Personal Care', subcategory: 'Personal Hygiene & Hair Care', nic: 'nic2004:20222', domain: 'ONDC:RET13' },
  { name: 'Toothbrush', prompt: 'oral care toothbrush', category: 'Health & Personal Care', subcategory: 'Personal Hygiene & Hair Care', nic: 'nic2004:20222', domain: 'ONDC:RET13' },
  { name: 'Digital Thermometer Oximeter', prompt: 'medical digital thermometer or finger pulse oximeter', category: 'Health & Personal Care', subcategory: 'Medicines & Supplements', nic: 'nic2004:21001', domain: 'ONDC:RET18' },

  // Kitchen & Drinkware
  { name: 'Water Bottle', prompt: 'steel or plastic drinking water bottle flask', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Thermos Flask', prompt: 'stainless steel insulated vacuum thermos flask', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Coffee Mug', prompt: 'ceramic coffee tea drinking cup mug with ear handle', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Lunch Box Tiffin', prompt: 'stainless steel or plastic lunch box tiffin carrier', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Pressure Cooker', prompt: 'stainless steel aluminium pressure cooker pot with lid', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Frying Pan', prompt: 'non-stick cooking frying pan kadai skillet', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Kitchen Knife', prompt: 'kitchen chef cutting knife', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Kitchen Spatula', prompt: 'kitchen cooking spatula turner spoon', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Potato Masher', prompt: 'kitchen potato masher utensil', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Dinner Plate Bowl', prompt: 'ceramic or steel dining plate thali bowl', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Chopping Board', prompt: 'wooden or plastic kitchen cutting chopping board', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },
  { name: 'Wine Glass Tumbler', prompt: 'clear drinking water glass or wine goblet', category: 'Home & Garden', subcategory: 'Kitchen, Drinkware & Cookware', nic: 'nic2004:36912', domain: 'ONDC:RET16' },

  // Fashion Apparel, Bags & Accessories
  { name: 'T-Shirt', prompt: 'short sleeve crew neck cotton t-shirt', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Casual Shirt', prompt: 'collared button-down formal or casual shirt', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Kurta', prompt: 'Indian traditional cotton kurta tunic', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Saree', prompt: 'draped Indian silk or cotton saree with border', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Women Dress Gown', prompt: 'women sleeveless or long dress frock gown', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Jeans Trousers', prompt: 'full length denim blue jeans trousers pant legs', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Hoodie Jacket', prompt: 'zipper hooded sweatshirt coat jacket', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Socks Pack', prompt: 'pair of cotton ankle crew socks', category: 'Fashion & Lifestyle', subcategory: 'Clothing & Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
  { name: 'Backpack', prompt: 'school travel laptop backpack rucksack bag with straps', category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
  { name: 'Handbag Tote', prompt: 'women shoulder handbag purse tote bag', category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
  { name: 'Travel Suitcase', prompt: 'hardshell rolling trolley travel luggage suitcase', category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
  { name: 'Leather Belt', prompt: 'rolled brown or black leather waist belt with metal buckle', category: 'Fashion & Lifestyle', subcategory: 'Fashion Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Leather Wallet', prompt: 'folded leather bifold pocket wallet', category: 'Fashion & Lifestyle', subcategory: 'Fashion Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Wrist Watch', prompt: 'analog wristwatch with metal or leather strap', category: 'Fashion & Lifestyle', subcategory: 'Fashion Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Sunglasses', prompt: 'dark lens framed sunglasses eyewear', category: 'Fashion & Lifestyle', subcategory: 'Fashion Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Baseball Cap', prompt: 'fabric baseball cap sun hat', category: 'Fashion & Lifestyle', subcategory: 'Fashion Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Umbrella', prompt: 'open or folded rain umbrella', category: 'Fashion & Lifestyle', subcategory: 'Fashion Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
  { name: 'Necklace Jewelry Set', prompt: 'gold silver fashion necklace earring jewelry ornament', category: 'Jewelry & Accessories', subcategory: 'Jewelry & Accessories', nic: 'nic2004:32121', domain: 'ONDC:RET12' },

  // Grocery, Food & Beverages
  { name: 'Tea Coffee Pack', prompt: 'packaged tea leaves pouch or instant coffee jar', category: 'Food & Beverages', subcategory: 'Beverages', nic: 'nic2004:15540', domain: 'ONDC:RET10' },
  { name: 'Cooking Oil Bottle', prompt: 'cooking vegetable oil bottle or ghee container jar', category: 'Food & Beverages', subcategory: 'Packaged Food & Snacks', nic: 'nic2004:15201', domain: 'ONDC:RET10' },
  { name: 'Spices Masala Box', prompt: 'Indian spices masala packet or spice box dabba', category: 'Food & Beverages', subcategory: 'Packaged Food & Snacks', nic: 'nic2004:15201', domain: 'ONDC:RET10' },
  { name: 'Honey Jar', prompt: 'glass jar filled with golden honey', category: 'Food & Beverages', subcategory: 'Packaged Food & Snacks', nic: 'nic2004:15201', domain: 'ONDC:RET10' },
  { name: 'Snacks Biscuits Pack', prompt: 'chips namkeen biscuits cookies snack packet', category: 'Food & Beverages', subcategory: 'Packaged Food & Snacks', nic: 'nic2004:15201', domain: 'ONDC:RET10' },
  { name: 'Dry Fruits Nuts Pack', prompt: 'almonds cashews raisins dry fruits nuts pack', category: 'Food & Beverages', subcategory: 'Packaged Food & Snacks', nic: 'nic2004:15201', domain: 'ONDC:RET10' },
  { name: 'Rice Grains Bag', prompt: 'bag sack of basmati rice lentils flour atta', category: 'Food & Beverages', subcategory: 'Packaged Food & Snacks', nic: 'nic2004:15201', domain: 'ONDC:RET10' },
  { name: 'Chocolate Candy Bar', prompt: 'wrapped chocolate bar candy confectionery', category: 'Food & Beverages', subcategory: 'Bakery & Prepared Food', nic: 'nic2004:15501', domain: 'ONDC:RET11' },
  { name: 'Soft Drink Juice Bottle', prompt: 'fruit juice or cold soft drink bottle can', category: 'Food & Beverages', subcategory: 'Beverages', nic: 'nic2004:15540', domain: 'ONDC:RET10' },
  { name: 'Fresh Fruit', prompt: 'fresh apple banana mango orange grapes fruit', category: 'Food & Beverages', subcategory: 'Fruits & Vegetables', nic: 'nic2004:15301', domain: 'ONDC:RET10' },
  { name: 'Fresh Vegetable', prompt: 'fresh tomato potato onion carrot broccoli vegetable', category: 'Food & Beverages', subcategory: 'Fruits & Vegetables', nic: 'nic2004:15301', domain: 'ONDC:RET10' },

  // Furniture, Home Furnishing & Decor
  { name: 'Office Study Desk', prompt: 'wooden office computer study table desk with storage drawers', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Dining Table', prompt: 'rectangular wooden dining table furniture', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Chair', prompt: 'ergonomic office swivel chair or wooden dining chair', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Sofa Couch', prompt: 'living room cushioned 3-seater fabric or leather sofa couch', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Wardrobe Cabinet', prompt: 'tall wooden wardrobe cupboard closet almirah with doors', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Bookshelf Storage Rack', prompt: 'multi-tier wooden or metal bookshelf storage rack', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Wooden Bed Frame', prompt: 'bedroom double bed frame with headboard and mattress', category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:36101', domain: 'ONDC:RET16' },
  { name: 'Cotton Towel', prompt: 'folded cotton bath hand towel stack', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Bedsheet Pillow Set', prompt: 'bedroom bedsheet comforter blanket cushion pillow set', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Window Curtain Carpet', prompt: 'window curtain drape or woven floor rug carpet', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Wall Mirror Frame', prompt: 'decorative wall hanging mirror or photo frame', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Indoor Potted Plant', prompt: 'green indoor houseplant in ceramic or plastic flowerpot', category: 'Home & Garden', subcategory: 'Garden & Plants', nic: 'nic2004:01120', domain: 'ONDC:RET16' },
  { name: 'Flower Vase Decor', prompt: 'decorative ceramic glass flower vase home decor', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Wall Clock', prompt: 'round analog wall hanging clock', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },
  { name: 'Scented Candle', prompt: 'glass jar scented decorative candle', category: 'Home & Garden', subcategory: 'Home Decor & Textiles', nic: 'nic2004:36911', domain: 'ONDC:RET16' },

  // Cycling, Sports, Music, Books, Art, Toys, Auto & Pets
  { name: 'Bicycle', prompt: 'adult bicycle mountain road cycle two wheels frame handlebars pedals', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Cricket Bat', prompt: 'wooden willow cricket bat', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Badminton Racket', prompt: 'badminton or tennis racket with strings', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Sports Ball', prompt: 'round football soccer ball basketball cricket ball', category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
  { name: 'Yoga Mat', prompt: 'rolled foam yoga exercise fitness mat', category: 'Sports & Fitness', subcategory: 'Fitness Equipment', nic: 'nic2004:32302', domain: 'ONDC:RET12' },
  { name: 'Gym Dumbbell', prompt: 'metal or rubber hex gym dumbbell weight', category: 'Sports & Fitness', subcategory: 'Fitness Equipment', nic: 'nic2004:32302', domain: 'ONDC:RET12' },
  { name: 'Acoustic Guitar', prompt: 'wooden six-string acoustic or electric guitar musical instrument', category: 'Books & Media', subcategory: 'Stationery & Office', nic: 'nic2004:58113', domain: 'ONDC:RET16' },
  { name: 'Notebook Pens Set', prompt: 'spiral ruled notebook diary pens stationery set', category: 'Books & Media', subcategory: 'Stationery & Office', nic: 'nic2004:58113', domain: 'ONDC:RET16' },
  { name: 'Printed Book', prompt: 'hardcover or paperback printed reading book', category: 'Books & Media', subcategory: 'Books', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
  { name: 'Artist Paintbrush', prompt: 'thin artist watercolor or oil paint brush set', category: 'Books & Media', subcategory: 'Stationery & Office', nic: 'nic2004:58113', domain: 'ONDC:RET16' },
  { name: 'Kids Toy', prompt: 'children plush teddy bear doll or colorful building blocks toy', category: 'Toys & Games', subcategory: 'Toys & Games', nic: 'nic2004:32401', domain: 'ONDC:RET16' },
  { name: 'Motorcycle Helmet', prompt: 'full-face motorcycle scooter two-wheeler riding helmet', category: 'Automotive', subcategory: 'Automotive', nic: 'nic2004:50300', domain: 'ONDC:RET14' },
  { name: 'Car Tyre Wheel', prompt: 'black rubber car bike tire wheel', category: 'Automotive', subcategory: 'Automotive', nic: 'nic2004:50300', domain: 'ONDC:RET14' },
  { name: 'Hardware Hand Tool', prompt: 'hardware hand tool screwdriver wrench pliers power drill', category: 'Home & Garden', subcategory: 'Cleaning & Bath Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
  { name: 'Pet Food Collar', prompt: 'pet dog cat dry food kibble bag or collar', category: 'Pet Supplies', subcategory: 'Pet Supplies', nic: 'nic2004:47990', domain: 'ONDC:RET10' },
];

const TEMPLATES = [
  (p) => `a studio product photograph of a ${p}`,
  (p) => `an e-commerce catalog photo showing ${p}`,
  (p) => `a clear isolated photo of ${p}`,
];

async function main() {
  const MODEL_ID = 'Xenova/siglip-base-patch16-224';
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
  const textModel = await SiglipTextModel.from_pretrained(MODEL_ID, { dtype: 'q8' });

  const dim = 768;
  const templateAccum = RETAIL_CATALOG.map(() => new Float64Array(dim));

  for (const tmpl of TEMPLATES) {
    const texts = RETAIL_CATALOG.map((r) => tmpl(r.prompt));
    const textInputs = tokenizer(texts, { padding: 'max_length', truncation: true });
    const { pooler_output: textOut } = await textModel(textInputs);
    const outDim = textOut.dims[1];
    const data = textOut.data;
    for (let i = 0; i < RETAIL_CATALOG.length; i++) {
      let sq = 0;
      for (let j = 0; j < outDim; j++) sq += data[i * outDim + j] * data[i * outDim + j];
      const inv = 1 / Math.sqrt(Math.max(1e-12, sq));
      for (let j = 0; j < outDim; j++) {
        templateAccum[i][j] += data[i * outDim + j] * inv;
      }
    }
  }

  const items = RETAIL_CATALOG.map((item, i) => {
    const vec = templateAccum[i];
    let sq = 0;
    for (let j = 0; j < dim; j++) sq += vec[j] * vec[j];
    const inv = 1 / Math.sqrt(Math.max(1e-12, sq));
    const rounded = Array.from(vec, (v) => Math.round((v * inv) * 10000) / 10000);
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
