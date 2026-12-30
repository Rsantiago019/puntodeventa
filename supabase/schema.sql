create table staff(user_id uuid primary key references auth.users, name text not null);
create table products(
  id uuid primary key default gen_random_uuid(),
  barcode text, name text not null, category text not null default 'General',
  cost numeric(12,2) not null default 0 check(cost>=0),
  price numeric(12,2) not null check(price>=0),
  stock int not null default 0 check(stock>=0), min_stock int not null default 0,
  image_url text, active boolean not null default true,
  created_at timestamptz not null default now());
create unique index on products(barcode);
create table ticket_counter(id int primary key, last bigint not null);
insert into ticket_counter values(1,0);
create table sales(
  id uuid primary key, ticket_no bigint unique, cashier uuid not null references staff,
  method text not null check(method in('efectivo','transferencia','debito','credito','fiado')),
  customer text, subtotal numeric(12,2) default 0, discount numeric(12,2) default 0,
  total numeric(12,2) default 0, paid numeric(12,2) default 0, change numeric(12,2) default 0,
  status text not null default 'ok' check(status in('ok','anulada')),
  created_at timestamptz not null default now());
create index on sales(created_at);
create table sale_items(
  id bigserial primary key, sale_id uuid not null references sales,
  product_id uuid not null references products, name text not null,
  qty int not null check(qty>0), price numeric(12,2) not null, cost numeric(12,2) not null,
  discount numeric(12,2) not null default 0);
create index on sale_items(sale_id);

create function is_staff() returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from staff where user_id=auth.uid()) $$;
alter table staff enable row level security;
alter table ticket_counter enable row level security;
alter table products enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
create policy p_all on products for select using(is_staff());
create policy p_ins on products for insert with check(is_staff());
create policy p_upd on products for update using(is_staff());
create policy s_sel on sales for select using(is_staff());
create policy i_sel on sale_items for select using(is_staff());

create function process_sale(p_id uuid,p_items jsonb,p_discount numeric,p_method text,p_paid numeric,p_customer text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare it record; p products; v_sub numeric:=0; v_total numeric;
begin
  if not is_staff() then raise exception 'No autorizado'; end if;
  insert into sales(id,cashier,method,customer) values(p_id,auth.uid(),p_method,p_customer)
    on conflict(id) do nothing;
  if found then
    if coalesce(jsonb_array_length(p_items),0)=0 then raise exception 'Carrito vacío'; end if;
    -- orden fijo por producto: evita deadlocks entre cajas
    for it in select * from jsonb_to_recordset(p_items) as x(id uuid,qty int,discount numeric) order by id loop
      if it.qty is null or it.qty<=0 then raise exception 'Cantidad inválida'; end if;
      update products set stock=stock-it.qty where id=it.id and active and stock>=it.qty returning * into p;
      if not found then raise exception 'Sin stock: %',coalesce((select name from products where id=it.id),'producto'); end if;
      if coalesce(it.discount,0)<0 or coalesce(it.discount,0)>p.price*it.qty then raise exception 'Descuento inválido'; end if;
      insert into sale_items(sale_id,product_id,name,qty,price,cost,discount)
        values(p_id,p.id,p.name,it.qty,p.price,p.cost,coalesce(it.discount,0));
      v_sub:=v_sub+p.price*it.qty-coalesce(it.discount,0);
    end loop;
    if p_discount<0 or p_discount>v_sub then raise exception 'Descuento inválido'; end if;
    v_total:=v_sub-p_discount;
    if p_method='efectivo' and p_paid<v_total then raise exception 'Pago insuficiente'; end if;
    if p_method='fiado' and coalesce(trim(p_customer),'')='' then raise exception 'Falta el nombre del cliente'; end if;
    update ticket_counter set last=last+1 where id=1;
    update sales set ticket_no=(select last from ticket_counter where id=1),subtotal=v_sub,discount=p_discount,total=v_total,
      paid=case when p_method='efectivo' then p_paid when p_method='fiado' then 0 else v_total end,
      change=case when p_method='efectivo' then p_paid-v_total else 0 end where id=p_id;
  end if;
  return (select to_jsonb(s)||jsonb_build_object('items',(select jsonb_agg(i) from sale_items i where i.sale_id=s.id))
          from sales s where s.id=p_id);
end $$;

create function void_sale(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_staff() then raise exception 'No autorizado'; end if;
  update sales set status='anulada' where id=p_id and status='ok';
  if not found then raise exception 'La venta no existe o ya fue anulada'; end if;
  update products p set stock=p.stock+i.q
    from (select product_id,sum(qty) q from sale_items where sale_id=p_id group by 1) i where p.id=i.product_id;
end $$;
revoke execute on function process_sale, void_sale from public, anon;
grant execute on function process_sale, void_sale to authenticated;

create view daily_summary with(security_invoker=true) as
select (s.created_at at time zone 'America/Argentina/Buenos_Aires')::date as day, s.method,
  sum(s.total) total, sum(s.total-c.cost) profit
from sales s join (select sale_id,sum(cost*qty) cost from sale_items group by 1) c on c.sale_id=s.id
where s.status='ok' group by 1,2;
