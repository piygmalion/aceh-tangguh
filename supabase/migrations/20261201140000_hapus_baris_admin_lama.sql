-- Perbaikan bug Fase 5 (C1). Peran 'admin' lama sudah dialihkan ke admin_provinsi,
-- tetapi 12 baris 'admin' masih tersisa di matriks peran. Aplikasi dulu bisa
-- membiarkan baris lama itu mengalahkan baris admin_provinsi. Baris lama disalin
-- ke admin_provinsi bila belum ada (tidak terjadi di prod), lalu dihapus.

insert into public.admin_role_modules (role, module, allowed)
select 'admin_provinsi', a.module, a.allowed
from public.admin_role_modules a
where a.role = 'admin'
  and not exists (
    select 1 from public.admin_role_modules b
    where b.role = 'admin_provinsi' and b.module = a.module
  );

delete from public.admin_role_modules where role = 'admin';
