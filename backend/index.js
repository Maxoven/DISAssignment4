import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import fs from 'fs';
import { Pool } from 'pg';
import { MongoClient } from 'mongodb';

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Postgres setup with retry
const pgConfig = {
  host: process.env.PGHOST || 'localhost',
  user: process.env.PGUSER || 'demo',
  password: process.env.PGPASSWORD || 'demo',
  database: process.env.PGDATABASE || 'demo',
};
const pool = new Pool(pgConfig);

// Mongo setup
const mongoUrl = process.env.MONGO_URL || 'mongodb://localhost:27017';
const mongoClient = new MongoClient(mongoUrl);
let mongoDb;

async function initDatabases(){
  // Wait for Postgres to be connectable
  let connected = false;
  for(let i=0;i<30;i++){
    try{
      await pool.query('SELECT 1');
      connected = true;
      break;
    }catch(e){
      console.log('Waiting for Postgres...', i, e.message);
      await new Promise(r=>setTimeout(r,1000));
    }
  }
  if(!connected) throw new Error('Postgres not available');

  // Ensure tables exist
  const sql = fs.readFileSync('pg-init.sql', 'utf8');
  await pool.query(sql);

  // Connect to Mongo and seed
  await mongoClient.connect();
  mongoDb = mongoClient.db('demo_db');
  // Seed minimal data if not present
  const custCount = await mongoDb.collection('customers').countDocuments();
  if(custCount === 0){
    await mongoDb.collection('customers').insertMany([
      { _id: 'm_cust_1', name: 'Dmitri', email: 'dmitri@example.com' },
      { _id: 'm_cust_2', name: 'Elena', email: 'elena@example.com' }
    ]);
  }
  const prodCount = await mongoDb.collection('products').countDocuments();
  if(prodCount === 0){
    await mongoDb.collection('products').insertMany([
      { _id: 'm_prod_1', name:'MongoWidget', price:11.0},
      { _id: 'm_prod_2', name:'MongoGadget', price:21.25}
    ]);
  }
  const orderCount = await mongoDb.collection('orders').countDocuments();
  if(orderCount === 0){
    await mongoDb.collection('orders').insertMany([
      { _id:'m_ord_1', customer_id:'m_cust_1', product_id:'m_prod_1', qty:3, source:'mongo' },
      { _id:'m_ord_2', customer_id:'m_cust_2', product_id:'m_prod_2', qty:1, source:'mongo' }
    ]);
  }

  console.log('Databases initialized');
}

let rr = 0;
function chooseDbForWrite(){
  rr = (rr + 1) % 2;
  return rr === 0 ? 'sql' : 'mongo';
}

// Unified endpoints
app.get('/api/unified/customers', async (req,res)=>{
  try{
    const sqlRes = await pool.query('SELECT id::text AS id, name, email, true AS from_sql FROM customers');
    const mongoRes = await mongoDb.collection('customers').find().toArray();
    const mongoNorm = mongoRes.map(c=>({ id: c._id.toString(), name: c.name, email: c.email, from_sql:false }));
    res.json({ customers: [...sqlRes.rows, ...mongoNorm] });
  }catch(e){
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/unified/customers-with-orders', async (req,res)=>{
  try{
    const pgOrders = (await pool.query('SELECT id::text AS id, customer_id::text, product_id::text, qty, source FROM orders')).rows;
    const pgCusts = (await pool.query('SELECT id::text AS id, name FROM customers')).rows;
    const mongoOrders = await mongoDb.collection('orders').find().toArray();
    const mongoCusts = await mongoDb.collection('customers').find().toArray();

    const custMap = new Map();
    for(const c of pgCusts) custMap.set(c.id, { id:c.id, name:c.name, source:'sql' });
    for(const c of mongoCusts) custMap.set(c._id.toString(), { id:c._id.toString(), name:c.name, source:'mongo' });

    const allOrders = [
      ...pgOrders.map(o=>({ id:o.id, customer_id:o.customer_id, product_id:o.product_id, qty:o.qty, source:o.source })),
      ...mongoOrders.map(o=>({ id:o._id.toString(), customer_id:o.customer_id, product_id:o.product_id, qty:o.qty, source:o.source }))
    ];

    const customers = [];
    for(const [id, cust] of custMap){
      customers.push({ id, name: cust.name, source: cust.source, orders: allOrders.filter(o=>o.customer_id === id) });
    }
    res.json({ customers });
  }catch(e){
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/unified/customers', async (req,res)=>{
  try{
    const { name, email } = req.body;
    const chosen = chooseDbForWrite();
    if(chosen === 'sql'){
      const r = await pool.query('INSERT INTO customers(name,email) VALUES($1,$2) RETURNING id', [name,email]);
      return res.json({ id: r.rows[0].id.toString(), db:'sql' });
    } else {
      const r = await mongoDb.collection('customers').insertOne({ name, email });
      return res.json({ id: r.insertedId.toString(), db:'mongo' });
    }
  }catch(e){
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/unified/customers/:id', async (req,res)=>{
  try{
    const id = req.params.id;
    const { name, email } = req.body;
    if(/^[0-9]+$/.test(id)){
      await pool.query('UPDATE customers SET name=$1, email=$2 WHERE id=$3', [name,email,id]);
      return res.json({ updated: true, db:'sql' });
    } else {
      await mongoDb.collection('customers').updateOne({ _id: id }, { $set: { name, email } });
      return res.json({ updated: true, db:'mongo' });
    }
  }catch(e){
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/unified/customers/:id', async (req,res)=>{
  try{
    const id = req.params.id;
    if(/^[0-9]+$/.test(id)){
      await pool.query('DELETE FROM customers WHERE id=$1', [id]);
      return res.json({ deleted:true, db:'sql' });
    } else {
      await mongoDb.collection('customers').deleteOne({ _id: id });
      return res.json({ deleted:true, db:'mongo' });
    }
  }catch(e){
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// simple product endpoints (separate DBs)
app.get('/api/sql/products', async (req,res)=>{
  const r = await pool.query('SELECT id::text AS id, name, price FROM products');
  res.json(r.rows);
});
app.get('/api/mongo/products', async (req,res)=>{
  const rows = await mongoDb.collection('products').find().toArray();
  res.json(rows.map(p=>({ id:p._id.toString(), name:p.name, price:p.price })));
});

const PORT = 4000;
initDatabases().then(()=>{
  app.listen(PORT, ()=>console.log('Backend listening on', PORT));
}).catch(err=>{
  console.error('Failed to init DBs', err);
  process.exit(1);
});
