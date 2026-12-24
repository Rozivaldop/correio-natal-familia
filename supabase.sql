create table public.participantes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 40),
  apelido text check (char_length(apelido) <= 30),
  criado_em timestamptz not null default now()
);
create table public.cartas (
  id uuid primary key default gen_random_uuid(),
  destinatario_id uuid not null references public.participantes on delete cascade,
  remetente text check (char_length(remetente) <= 40),
  mensagem text not null check (char_length(mensagem) between 1 and 300),
  modelo text not null check (modelo in ('classico','dourado','fofo')),
  aprovada boolean not null default false,
  exibida boolean not null default false,
  criado_em timestamptz not null default now()
);
create table public.tv_estado (
  id int primary key check (id = 1),
  tela text not null default 'qr' check (tela in ('qr','carta')),
  carta_id uuid references public.cartas on delete set null,
  total_cartas int not null default 0,
  atualizado_em timestamptz not null default now()
);
insert into public.tv_estado (id) values (1);

-- Contador público sem expor o conteúdo das cartas
create function public.contar_cartas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.tv_estado set total_cartas = (select count(*) from public.cartas) where id = 1;
  return null;
end $$;
create trigger cartas_contador after insert or delete on public.cartas
for each statement execute function public.contar_cartas();

alter table public.participantes enable row level security;
alter table public.cartas enable row level security;
alter table public.tv_estado enable row level security;

grant select on public.participantes, public.tv_estado, public.cartas to anon;
grant insert on public.cartas to anon;
grant all on public.participantes, public.cartas, public.tv_estado to authenticated;

create policy "ler participantes" on public.participantes for select using (true);
create policy "admin participantes" on public.participantes for all to authenticated using (true) with check (true);
create policy "ler tv" on public.tv_estado for select using (true);
create policy "admin tv" on public.tv_estado for update to authenticated using (true) with check (true);
create policy "enviar carta" on public.cartas for insert to anon
  with check (aprovada = false and exibida = false);
-- Visitantes só leem a carta que está na TV agora
create policy "ler carta na tv" on public.cartas for select to anon
  using (id in (select carta_id from public.tv_estado where tela = 'carta'));
create policy "admin cartas" on public.cartas for all to authenticated using (true) with check (true);

alter publication supabase_realtime add table public.participantes, public.cartas, public.tv_estado;
