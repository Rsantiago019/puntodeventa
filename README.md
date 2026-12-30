# POS móvil

## Instalación
1. `npx create-next-app@latest mi-pos --ts --tailwind --app --no-src-dir`
2. `npm i @supabase/supabase-js @supabase/ssr @vercel/blob html5-qrcode sharp`
3. Copiar estas carpetas dentro del proyecto.
4. Ejecutar `supabase/schema.sql` en el SQL Editor de Supabase.
5. En Supabase Auth: desactivar el registro público, crear el usuario y habilitarlo:
   `insert into staff values('<uuid del usuario>','Caja 1');`
6. `.env.local`: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, BLOB_READ_WRITE_TOKEN (store público).
7. `npm run dev` y abrir /pos. La cámara en el celular exige HTTPS (por ejemplo, un deploy en Vercel).

## Estructura
    app/actions.ts          venta, alta de producto, fotos
    app/login/page.tsx
    app/pos/page.tsx
    components/             Pos, BarcodeScanner, ReceiptTicket
    lib/                    supabase, types
    supabase/schema.sql     tablas, RLS, process_sale, void_sale, daily_summary

## Pendiente
Pantallas de inventario (CRUD), historial/reimpresión/anulación y arqueo; apertura y cierre de caja;
navegación inferior; manifest y service worker (PWA); PIN por turno; descarga del ticket como imagen.
Todos los usuarios de `staff` tienen los mismos permisos y pueden ver costos.
