import React, { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

export default function App(){
  const [customers, setCustomers] = useState([]);
  const [custWithOrders, setCustWithOrders] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  async function load(){
    const r1 = await fetch(`${API}/api/unified/customers`);
    const j1 = await r1.json();
    setCustomers(j1.customers || []);
    const r2 = await fetch(`${API}/api/unified/customers-with-orders`);
    const j2 = await r2.json();
    setCustWithOrders(j2.customers || []);
  }

  useEffect(()=>{ load(); }, []);

  async function save(){
    await fetch(`${API}/api/unified/customers`, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ name, email })
    });
    setName(''); setEmail('');
    load();
  }

  return (
    <div style={{padding:20,fontFamily:'Arial, sans-serif'}}>
      <h1>Unified Multi-DB Demo (minimal)</h1>
      <div style={{marginBottom:16}}>
        <input placeholder='name' value={name} onChange={e=>setName(e.target.value)} style={{marginRight:8}}/>
        <input placeholder='email' value={email} onChange={e=>setEmail(e.target.value)} style={{marginRight:8}}/>
        <button onClick={save}>Create customer</button>
      </div>

      <h2>All customers (combined)</h2>
      <ul>
        {customers.map(c=> <li key={c.id}>{c.name} — {c.email} <small>({c.from_sql? 'sql':'mongo'})</small></li>)}
      </ul>

      <h2>Customers with orders (joined)</h2>
      {custWithOrders.map(c=>(
        <div key={c.id} style={{border:'1px solid #ddd',padding:8,marginBottom:8}}>
          <b>{c.name}</b> <i>({c.source})</i>
          <ul>{c.orders.map(o=> <li key={o.id}>order {o.id} — qty {o.qty} — source {o.source}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
