'use client';
import { createBrowserClient } from '@supabase/ssr';
import { useState } from 'react';
export default function Login(){
  const [error,setError]=useState('');
  async function enter(f:FormData){
    const s=createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const {error}=await s.auth.signInWithPassword({email:String(f.get('email')),password:String(f.get('password'))});
    if(error) setError('Email o contraseña incorrectos'); else location.href='/pos';
  }
  return <form action={enter} className="mx-auto grid max-w-xs gap-3 p-6">
    <input name="email" type="email" placeholder="Email" required className="rounded border p-3"/>
    <input name="password" type="password" placeholder="Contraseña" required className="rounded border p-3"/>
    <button className="rounded bg-teal-700 p-3 text-white">Ingresar</button><p role="alert">{error}</p>
  </form>;
}
