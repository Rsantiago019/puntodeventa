'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BarcodeScanner from './BarcodeScanner';
import ReceiptTicket from './ReceiptTicket';
import { processSale, createProduct } from '@/app/actions';
import { Product, Sale, money } from '@/lib/types';

type Line={p:Product;qty:number;discount:number};
const field='w-full rounded border p-3 bg-transparent';

async function shrink(file:File){
  const img=await createImageBitmap(file), k=Math.min(1,800/Math.max(img.width,img.height));
  const c=document.createElement('canvas'); c.width=img.width*k; c.height=img.height*k;
  c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);
  return new Promise<Blob>((ok,no)=>c.toBlob(b=>b?ok(b):no(),'image/jpeg',0.8));
}

export default function Pos({products}:{products:Product[]}){
  const router=useRouter();
  const [list,setList]=useState(products);
  useEffect(()=>setList(products),[products]);
  const [cart,setCart]=useState<Line[]>([]);
  const [q,setQ]=useState(''), [cat,setCat]=useState(''), [scan,setScan]=useState(false), [open,setOpen]=useState(false);
  const [missing,setMissing]=useState<string|null>(null), [msg,setMsg]=useState('');
  const [method,setMethod]=useState('efectivo'), [paid,setPaid]=useState(''), [off,setOff]=useState(''), [customer,setCustomer]=useState('');
  const [sale,setSale]=useState<Sale|null>(null), [saleId,setSaleId]=useState<string|null>(null), [busy,setBusy]=useState(false);

  const total=Math.max(0,cart.reduce((t,l)=>t+l.p.price*l.qty-l.discount,0)-Number(off));
  const change=Number(paid)-total;

  const add=(p:Product)=>{setMsg(`Agregado: ${p.name}`);setCart(c=>c.some(l=>l.p.id===p.id)
    ?c.map(l=>l.p.id===p.id?{...l,qty:Math.min(l.qty+1,p.stock)}:l)
    :p.stock>0?[...c,{p,qty:1,discount:0}]:(setMsg(`Sin stock: ${p.name}`),c))};
  const byCode=(code:string)=>{const p=list.find(x=>x.barcode===code);if(p)add(p);else{setMissing(code);setScan(false)}};
  const patch=(id:string,d:Partial<Line>)=>setCart(c=>c.map(l=>l.p.id===id?{...l,...d}:l).filter(l=>l.qty>0));

  async function charge(){
    const id=saleId??crypto.randomUUID(); setSaleId(id); setBusy(true); setMsg('');
    try{
      const r=await processSale({id,method,customer,discount:Number(off),paid:Number(paid||total),
        items:cart.map(l=>({id:l.p.id,qty:l.qty,discount:l.discount}))});
      if(r.error){setMsg(r.error);router.refresh()} else {setSale(r.sale);router.refresh()}
    }catch{setMsg('Sin conexión. Tocá Cobrar otra vez: la venta no se duplica.')}
    setBusy(false);
  }
  async function create(f:FormData){
    try{
      const photo=f.get('photo') as File;
      if(photo.size) f.set('photo',await shrink(photo),'p.jpg'); else f.delete('photo');
      const r=await createProduct(f);
      if(r.error) return setMsg(r.error);
      setList(l=>[...l,r.product]); add(r.product); setMissing(null);
    }catch{setMsg('No se pudo guardar el producto. Probá de nuevo.')}
  }
  const reset=()=>{setSale(null);setSaleId(null);setCart([]);setPaid('');setOff('');setCustomer('');setMethod('efectivo');setOpen(false);setMsg('')};

  if(sale) return <ReceiptTicket sale={sale} onNew={reset}/>;
  if(missing!==null) return <form action={create} className="mx-auto grid max-w-md gap-3 p-4">
    <h1 className="text-xl font-bold">Producto no encontrado: {missing}</h1>
    <input name="barcode" defaultValue={missing} className={field}/>
    <input name="name" placeholder="Nombre" required className={field}/>
    {[['price','Precio de venta'],['cost','Precio de costo'],['stock','Stock']].map(([n,t])=>
      <input key={n} name={n} type="number" min="0" step={n==='stock'?1:0.01} placeholder={t} required className={field}/>)}
    <input name="photo" type="file" accept="image/*" capture="environment"/>
    <button className="rounded bg-teal-700 p-3 text-white">Crear y agregar</button>
    <button type="button" onClick={()=>setMissing(null)}>Cancelar</button><p role="alert">{msg}</p>
  </form>;

  const shown=list.filter(p=>(!cat||p.category===cat)&&(p.name.toLowerCase().includes(q.toLowerCase())||p.barcode?.includes(q)));
  return <main className="mx-auto max-w-md p-3 pb-28">
    <div className="flex gap-2">
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Nombre o código" className={field}
        onKeyDown={e=>{if(e.key==='Enter'&&/^\d{6,}$/.test(q)){byCode(q);setQ('')}}}/>
      <button onClick={()=>setScan(!scan)} className="rounded border px-4">{scan?'Cerrar':'Escanear'}</button>
    </div>
    {scan&&<div className="mt-2"><BarcodeScanner onScan={byCode}/></div>}
    <p role="status" className="py-1">{msg}</p>
    <div className="flex gap-2 overflow-x-auto">
      {['',...new Set(list.map(p=>p.category))].map(c=><button key={c} onClick={()=>setCat(c)}
        className={`rounded-full border px-4 py-2 ${c===cat?'bg-teal-700 text-white':''}`}>{c||'Todo'}</button>)}
    </div>
    <ul className="divide-y">{shown.map(p=><li key={p.id}>
      <button onClick={()=>add(p)} className="flex w-full items-center gap-3 py-3 text-left">
        {p.image_url&&<img src={p.image_url} alt="" className="size-12 rounded object-cover"/>}
        <span className="flex-1">{p.name}<small className={`block ${p.stock<=p.min_stock?'font-bold text-red-600':''}`}>Stock {p.stock}{p.stock<=p.min_stock&&' (bajo)'}</small></span>
        <b>{money(p.price)}</b>
      </button></li>)}</ul>

    <section className="fixed inset-x-0 bottom-0 mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl border bg-white p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] dark:bg-slate-900">
      <button onClick={()=>setOpen(!open)} className="flex w-full justify-between p-2 text-xl font-bold">
        <span>Carrito ({cart.reduce((n,l)=>n+l.qty,0)})</span><span>{money(total)}</span></button>
      {open&&<div className="grid gap-3">
        {cart.map(l=><div key={l.p.id} className="flex items-center gap-2">
          <span className="flex-1">{l.p.name}</span>
          <button onClick={()=>patch(l.p.id,{qty:l.qty-1})} className="size-11 rounded border">−</button>{l.qty}
          <button onClick={()=>patch(l.p.id,{qty:Math.min(l.qty+1,l.p.stock)})} className="size-11 rounded border">+</button>
          <input type="number" min="0" placeholder="Desc. $" value={l.discount||''} onChange={e=>patch(l.p.id,{discount:Number(e.target.value)})} className="w-20 rounded border p-2"/>
        </div>)}
        <input type="number" min="0" placeholder="Descuento total $" value={off} onChange={e=>setOff(e.target.value)} className={field}/>
        <select value={method} onChange={e=>setMethod(e.target.value)} className={field}>
          {[['efectivo','Efectivo'],['transferencia','Transferencia'],['debito','Débito'],['credito','Crédito'],['fiado','Cuenta corriente (fiado)']].map(([v,t])=><option key={v} value={v}>{t}</option>)}
        </select>
        {method==='efectivo'&&<><input type="number" inputMode="decimal" placeholder="Paga con (vacío = justo)" value={paid} onChange={e=>setPaid(e.target.value)} className={field}/>
          {paid&&<p className="text-lg">{change<0?'Falta':'Vuelto'}: {money(Math.abs(change))}</p>}</>}
        {method==='fiado'&&<input placeholder="Nombre del cliente" value={customer} onChange={e=>setCustomer(e.target.value)} className={field}/>}
        <p role="alert">{msg}</p>
        <button disabled={busy||!cart.length} onClick={charge} className="rounded bg-teal-700 p-4 text-lg text-white disabled:opacity-40">{busy?'Cobrando…':`Cobrar ${money(total)}`}</button>
      </div>}
    </section>
  </main>;
}
