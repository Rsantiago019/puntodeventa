import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import Pos from '@/components/Pos';
export default async function Page(){
  const s=await db();
  const {data:{user}}=await s.auth.getUser();
  if(!user) redirect('/login');
  const {data,error}=await s.from('products').select('id,barcode,name,category,price,stock,min_stock,image_url').eq('active',true).order('name');
  if(error) throw new Error(error.message);
  return <Pos products={data}/>;
}
