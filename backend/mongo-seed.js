/*
This file is optional; backend seeds Mongo automatically on startup if empty.
If you'd like to run manually:
node mongo-seed.js
*/
import { MongoClient } from 'mongodb';
const url = process.env.MONGO_URL || 'mongodb://localhost:27017';
const client = new MongoClient(url);

async function seed(){
  await client.connect();
  const db = client.db('demo_db');
  await db.collection('customers').insertMany([
    { _id: 'm_cust_1', name: 'Dmitri', email: 'dmitri@example.com' },
    { _id: 'm_cust_2', name: 'Elena', email: 'elena@example.com' }
  ], { ordered:false }).catch(()=>{});
  await db.collection('products').insertMany([
    { _id: 'm_prod_1', name:'MongoWidget', price:11.0},
    { _id: 'm_prod_2', name:'MongoGadget', price:21.25}
  ], { ordered:false }).catch(()=>{});
  await db.collection('orders').insertMany([
    { _id:'m_ord_1', customer_id:'m_cust_1', product_id:'m_prod_1', qty:3, source:'mongo' },
    { _id:'m_ord_2', customer_id:'m_cust_2', product_id:'m_prod_2', qty:1, source:'mongo' }
  ], { ordered:false }).catch(()=>{});
  await client.close();
}

seed().then(()=>console.log('seeded')).catch(console.error);
