require('dotenv').config();
const express = require('express');
const Odoo = require('odoo-xmlrpc');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// Odoo connection
const odoo = new Odoo({
  url: process.env.ODOO_URL,
  port: 443,
  db: process.env.ODOO_DB,
  username: process.env.ODOO_USER,
  password: process.env.ODOO_PASSWORD
});

let odooConnected = false;

odoo.connect(function (err) {
  if (err) {
    console.error('Odoo connection failed:', err);
    return;
  }
  console.log('✅ Connected to Odoo');
  odooConnected = true;
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    odoo_connected: odooConnected
  });
});

// Check stock
app.post('/api/check-stock', (req, res) => {
  const { product_name, size, color } = req.body;
  
  let domain = [['name', 'ilike', product_name]];
  
  odoo.execute_kw('product.product', 'search_read', 
    [domain, ['name', 'qty_available', 'list_price']], 
    function (err, products) {
      if (err || !products || products.length === 0) {
        return res.json({ 
          available: false, 
          message: 'المنتج غير متوفر' 
        });
      }
      
      const product = products[0];
      res.json({
        available: product.qty_available > 0,
        product_name: product.name,
        stock: product.qty_available,
        price: product.list_price,
        message: `${product.name} متوفر. السعر: ${product.list_price} درهم`
      });
    }
  );
});

// Track order
app.post('/api/track-order', (req, res) => {
  const { phone_number } = req.body;
  
  odoo.execute_kw('sale.order', 'search_read', 
    [[['partner_id.phone', 'ilike', phone_number]]], 
    function (err, orders) {
      if (err || !orders || orders.length === 0) {
        return res.json({ 
          found: false, 
          message: 'لم أجد الطلب' 
        });
      }
      
      const order = orders[0];
      res.json({
        found: true,
        order_number: order.name,
        status: order.state,
        message: `طلبك ${order.name} حالته: ${order.state}`
      });
    }
  );
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
