'use server';
import { put, del } from '@vercel/blob';
import sharp from 'sharp';
import { db } from '@/lib/supabase';

async function staff(){
  const s=await db();
  const {data}=await s.rpc('is_staff');
  if(!data) throw new Error('No autorizado');
  return s;
}

export async function processSale(a:{id:string;items:{id:string;qty:number;discount:number}[];discount:number;method:string;paid:number;customer:string}){
  const s=await db();
  const {data,error}=await s.rpc('process_sale',{p_id:a.id,p_items:a.items,p_discount:a.discount,p_method:a.method,p_paid:a.paid,p_customer:a.customer});
  return error?{error:error.message}:{sale:data};
}

export async function createProduct(f:FormData){
  const s=await staff();
  const file=f.get('photo') as File|null;
  let image_url:string|null=null;
  if(file?.size){
    if(file.size>900_000||!file.type.startsWith('image/')) return {error:'Foto inválida o muy pesada'};
    const webp=await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize(800,800,{fit:'inside'}).webp({quality:75}).toBuffer();
    image_url=(await put(`products/${crypto.randomUUID()}.webp`,webp,{access:'public',contentType:'image/webp'})).url;
  }
  const {data,error}=await s.from('products').insert({
    barcode:String(f.get('barcode'))||null,name:String(f.get('name')),
    price:Number(f.get('price')),cost:Number(f.get('cost')),stock:Number(f.get('stock')),image_url
  }).select().single();
  if(error){ if(image_url) await del(image_url); return {error:error.message}; }
  return {product:data};
}

export async function deleteImage(productId:string){
  const s=await staff();
  const {data}=await s.from('products').select('image_url').eq('id',productId).single();
  if(!data?.image_url) return;
  const {error}=await s.from('products').update({image_url:null}).eq('id',productId);
  if(error) throw new Error(error.message);
  await del(data.image_url);
}
