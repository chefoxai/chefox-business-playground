UPDATE chefox.plans
SET features = ARRAY[
  '1 Facebook Page',
  'Up to 100 products',
  '1,000 AI messages per month',
  'AI Messenger product replies',
  'Order and inventory management',
  'Sales overview and gross profit'
]
WHERE slug = 'starter';

UPDATE chefox.plans
SET features = ARRAY[
  'Up to 3 Facebook Pages',
  'Up to 1,000 products',
  '5,000 AI messages per month',
  'AI Messenger order collection',
  'Multi-Page product and inventory management',
  'Order history, sales analytics and gross profit'
]
WHERE slug = 'growth';

UPDATE chefox.plans
SET features = ARRAY[
  'Up to 10 Facebook Pages',
  'Up to 10,000 products',
  '20,000 AI messages per month',
  'AI Messenger order collection',
  'Product and inventory management',
  'Sales analytics and gross profit'
]
WHERE slug = 'scale';
