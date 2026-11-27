# BikeTrack Urbano

Aplicativo React + Vite para registrar pedaladas com GPS e salvar no Supabase Auth e na tabela `public.rotas_bike`.

## Fluxo do aplicativo

![Fluxo das telas do BikeTrack Urbano](docs/fluxo-biketrack.svg)

## Configuracao

1. Preencha o arquivo `.env` com a URL e a chave publica (anon/publishable) do seu projeto Supabase.
2. No SQL Editor do Supabase, execute `supabase/rotas_bike.sql`. Isso cria a tabela e ativa RLS: cada usuario ve e altera apenas os proprios trajetos.
3. No terminal, execute `npm install` e depois `npm run dev`.
4. Para gerar o build web, execute `npm run build`.

O GPS no navegador requer permissao de localizacao e contexto seguro (HTTPS ou localhost). A distancia exibida e aproximada, em linha reta entre os pontos GPS.

O arquivo `.env` esta protegido pelo `.gitignore`. Nunca use uma chave `service_role` no cliente; use a chave publica do projeto.
