export type Product={id:string;barcode:string|null;name:string;category:string;price:number;stock:number;min_stock:number;image_url:string|null};
export type Sale={id:string;ticket_no:number;created_at:string;method:string;customer:string|null;discount:number;total:number;paid:number;change:number;
  items:{id:number;name:string;qty:number;price:number;discount:number}[]};
export const money=(n:number)=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(n);
