begin;
create schema if not exists club;
revoke all on schema club from public, anon, authenticated;
create table club.members(
 id uuid primary key default gen_random_uuid(),
 email text unique not null, uid uuid unique references auth.users,
 name text not null check(length(trim(name)) between 1 and 80),
 teams text[] not null default '{}', admin boolean not null default false
);
create table club.entries(
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('bank','expense','adjust','bizum','link')),
 date date not null check(date between '1900-01-01' and '2200-12-31'),
 title text not null check(length(trim(title)) between 1 and 180),
 amount bigint not null check(abs(amount) between 1 and 9999999900),
 category text check(length(category)<=60),
 person uuid references club.members, dest uuid references club.members,
 ref uuid unique references club.entries,
 status text not null default 'ok' check(status in ('ok','pending','rejected')),
 actor uuid not null references club.members, at timestamptz not null default now(),
 reviewer uuid references club.members, reviewed timestamptz,
 check((kind='bank')=(person is null)), check((kind='bizum')=(dest is not null)),
 check((kind='link')=(ref is not null)),
 check(kind not in ('expense','bizum') or amount>0)
);
alter table club.members enable row level security;
alter table club.entries enable row level security;
create function club.balance(who uuid) returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(case when person=who then amount when dest=who then -amount end),0)
 from club.entries where status='ok'
$$;
create function public.vaquetes(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 m club.members; eco boolean; k text; p uuid; d uuid; a bigint; item jsonb; target uuid;
begin
 if auth.uid() is null then raise exception 'Cal iniciar sessió'; end if;
 perform pg_advisory_xact_lock(132621);
 update club.members set uid=auth.uid() where uid is null and email=(
 select lower(email) from auth.users where id=auth.uid() and email_confirmed_at is not null);
 select * into m from club.members where uid=auth.uid();
 if not found then raise exception 'Correu pendent de confirmació o autorització'; end if;
 eco:='Economia'=any(m.teams);
 target:=(payload->>'id')::uuid;
 if action='read' then
 return jsonb_build_object('me',m.id,
 'users',(select jsonb_agg(to_jsonb(u)-'uid'-'email' order by u.name) from club.members u),
 'entries',coalesce((select jsonb_agg(to_jsonb(e) order by e.at desc,e.id) from club.entries e
 where eco or e.person=m.id or e.dest=m.id),'[]'::jsonb));
 elsif action='invite' and m.admin then
 insert into club.members(name,email) values(payload->>'name',lower(trim(payload->>'email')));
 elsif action='member' and m.admin then
 if target=m.id and (payload->>'admin')::boolean is not true then raise exception 'No et pots retirar el rol'; end if;
 update club.members set name=payload->>'name',admin=(payload->>'admin')::boolean,
 teams=array(select trim(t) from jsonb_array_elements_text(payload->'teams') t where t is not null) where id=target;
 elsif action='review' and eco and payload->>'status' in ('ok','rejected') then
 update club.entries set status=payload->>'status',reviewer=m.id,reviewed=now()
 where id=target and kind='expense' and person<>m.id and status='pending';
 if not found then raise exception 'Revisió no permesa'; end if;
 elsif action='link' and eco then
 insert into club.entries(kind,date,title,amount,person,actor,ref)
 select 'link',date,title,amount,(payload->>'person')::uuid,m.id,id from club.entries where id=target and kind='bank';
 if not found then raise exception 'Moviment inexistent'; end if;
 elsif action='import' and eco then
 if jsonb_array_length(payload->'rows') not between 1 and 1000 then raise exception 'Mida incorrecta'; end if;
 for item in select value from jsonb_array_elements(payload->'rows') loop
 insert into club.entries(kind,date,title,amount,category,actor)
 values('bank',(item->>'date')::date,item->>'title',(item->>'amount')::bigint,item->>'category',m.id);
 end loop;
 elsif action='add' then
 k:=payload->>'kind';a:=(payload->>'amount')::bigint;
 if k='expense' then p:=m.id;
 elsif eco and k in ('adjust','bizum','bank') then
 if k<>'bank' then p:=(payload->>'person')::uuid; end if;
 if k='bizum' then
 d:=(payload->>'dest')::uuid;
 if p=d or a>least(-club.balance(p),club.balance(d)) then raise exception 'Bizum superior al saldo disponible'; end if;
 end if;
 else raise exception 'Accés denegat'; end if;
 insert into club.entries(kind,date,title,amount,category,person,dest,actor,status)
 values(k,(payload->>'date')::date,payload->>'title',a,payload->>'category',p,d,m.id,
 case when k='expense' then 'pending' else 'ok' end);
 else raise exception 'Accés denegat'; end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.vaquetes(text,jsonb) from public,anon;
grant execute on function public.vaquetes(text,jsonb) to authenticated;
create function public.vaquetes_mail(sender_id uuid,member_id uuid) returns text
language sql stable security definer set search_path='' as $$
 select u.email from club.members u where u.id=member_id and exists
 (select 1 from club.members where uid=sender_id and (admin or 'Economia'=any(teams)))
$$;
revoke all on function public.vaquetes_mail(uuid,uuid) from public,anon,authenticated;
grant execute on function public.vaquetes_mail(uuid,uuid) to service_role;
commit;
