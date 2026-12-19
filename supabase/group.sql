begin;
create table club.teams(name text primary key check(length(trim(name)) between 1 and 50));
create unique index team_unique on club.teams(lower(name));
insert into club.teams select distinct unnest(teams) from club.members;
insert into club.teams values ('Economia'),('Material') on conflict do nothing;
create table club.assets(
 id uuid primary key default gen_random_uuid(),
 code text unique not null check(length(code) between 1 and 40),
 title text not null check(length(title) between 1 and 100),
 type text not null check(type in ('Material','Instrument')),
 place text not null check(length(place) between 1 and 100),
 status text not null check(status in ('Disponible','En préstec','En reparació','De baixa')),
 holder uuid references club.members,
 notes text check(length(notes)<=600),
 version int not null default 1,
 check((status='En préstec')=(holder is not null))
);
create table club.changes(asset uuid references club.assets, version int, snapshot jsonb not null, primary key(asset,version));
alter table club.assets enable row level security;
alter table club.teams enable row level security;
alter table club.changes enable row level security;
alter function public.vaquetes(text,jsonb) set schema club;
revoke all on function club.vaquetes(text,jsonb) from authenticated;
create function public.vaquetes(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 m club.members; a club.assets; t text; ids uuid[]; data jsonb;
begin
 perform pg_advisory_xact_lock(132621);
 if action='read' then
 data:=club.vaquetes(action,payload);
 return data||jsonb_build_object(
 'teams',(select jsonb_agg(name order by name) from club.teams),
 'assets',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('history',
 (select jsonb_agg(snapshot order by version desc) from club.changes where asset=x.id)) order by x.code) from club.assets x),'[]'));
 end if;
 select * into m from club.members where uid=auth.uid();
 if not found and action in ('team','asset') then raise exception 'Cal iniciar sessió'; end if;
 if action='team' and m.admin then
 t:=trim(payload->>'team');
 if (payload->>'create')::boolean then insert into club.teams values(t);
 elsif not exists(select 1 from club.teams where name=t) then raise exception 'Comissió desconeguda';end if;
 if jsonb_typeof(payload->'ids') is distinct from 'array' then raise exception 'Falten membres';end if;
 ids:=array(select value::uuid from jsonb_array_elements_text(payload->'ids'));
 if exists(select unnest(ids) except select id from club.members) then raise exception 'Membre desconegut';end if;
 update club.members set teams=case when id=any(ids) then array_append(array_remove(teams,t),t) else array_remove(teams,t) end;
 elsif action='asset' and (m.admin or 'Material'=any(m.teams)) then
 if payload->>'id' is null then
 insert into club.assets(code,title,type,place,status,holder,notes)
 values(upper(trim(payload->>'code')),trim(payload->>'title'),payload->>'type',trim(payload->>'place'),payload->>'status',(payload->>'holder')::uuid,payload->>'notes') returning * into a;
 else
 update club.assets set code=upper(trim(payload->>'code')),title=trim(payload->>'title'),type=payload->>'type',place=trim(payload->>'place'),status=payload->>'status',holder=(payload->>'holder')::uuid,notes=payload->>'notes',version=version+1
 where id=(payload->>'id')::uuid and version=(payload->>'version')::int returning * into a;
 if not found then raise exception 'Fitxa modificada. Actualitza la pàgina.'; end if;
 end if;
 insert into club.changes values(a.id,a.version,to_jsonb(a)||jsonb_build_object('actor',m.id,'at',now()));
 else
 if action='member' and exists(select jsonb_array_elements_text(payload->'teams') except select name from club.teams) then raise exception 'Comissió desconeguda';end if;
 return club.vaquetes(action,payload);
 end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.vaquetes(text,jsonb) from public,anon;
grant execute on function public.vaquetes(text,jsonb) to authenticated;
commit;

