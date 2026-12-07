-- KN Agent thinks with OpenAI (ChatGPT models) instead of DeepSeek.
alter table public.integrations drop constraint if exists integrations_provider_check;
alter table public.integrations add constraint integrations_provider_check check (provider in ('zoom','fathom','email','deepseek','telegram','composio','openai'));
insert into public.integrations (provider, status) values ('openai', 'needs_setup') on conflict (provider) do nothing;
