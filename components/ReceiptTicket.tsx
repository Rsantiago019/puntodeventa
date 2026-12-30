'use client';
import { useState } from 'react';
import { Sale, money } from '@/lib/types';
const SHOP='Mi Comercio';

export default function ReceiptTicket({sale,onNew}:{sale:Sale;onNew:()=>void}){
  const [mm,setMm]=useState(80);
  const date=new Date(sale.created_at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'});
  const no=String(sale.ticket_no).padStart(8,'0');
  const rows:[string,number][]=[['Descuento',-sale.discount],['TOTAL',sale.total],['Pagado',sale.paid],['Vuelto',sale.change]];
  const text=[`*${SHOP}*`,`Comprobante ${no}`,date,
    ...sale.items.map(i=>`${i.qty} x ${i.name} (${money(i.price)}): ${money(i.qty*i.price-i.discount)}${i.discount?` (desc. ${money(i.discount)})`:''}`),
    ...rows.map(([k,v])=>`${k}: ${money(v)}`),`Pago: ${sale.method}`].join('\n');
  return <div className="p-4">
    <style>{`@media print{@page{margin:0}body *{visibility:hidden}.ticket,.ticket *{visibility:visible}.ticket{position:absolute;left:0;top:0;margin:0!important}}`}</style>
    <div className="ticket mx-auto bg-white p-[3mm] font-mono text-[11px] text-black" style={{width:`${mm===80?72:48}mm`}}>
      <h2 className="text-center text-base font-bold">{SHOP}</h2>
      <p>Comprobante {no}<br/>{date}{sale.customer&&<><br/>Cliente: {sale.customer}</>}</p>
      <hr className="my-1 border-dashed border-black"/>
      {sale.items.map(i=><div key={i.id}>
        <p>{i.name}</p>
        <p className="flex justify-between"><span>{i.qty} x {money(i.price)}</span><span>{money(i.qty*i.price)}</span></p>
        {i.discount>0&&<p>Desc. -{money(i.discount)}</p>}
      </div>)}
      <hr className="my-1 border-dashed border-black"/>
      {rows.map(([k,v])=><p key={k} className="flex justify-between"><span>{k}</span><span>{money(v)}</span></p>)}
      <p>Pago: {sale.method}</p><p className="text-center">No válido como factura</p>
    </div>
    <div className="mt-4 grid gap-2">
      <button onClick={()=>setMm(mm===80?58:80)} className="p-2 underline">Papel: {mm} mm</button>
      <button onClick={()=>window.print()} className="rounded border p-3">Imprimir ticket</button>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" className="rounded border p-3 text-center">Compartir por WhatsApp</a>
      <button onClick={onNew} className="rounded bg-teal-700 p-3 text-white">Nueva venta</button>
    </div>
  </div>;
}
