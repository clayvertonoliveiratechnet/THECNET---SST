# Armazenamento privado SST

Projeto: TECHNET Controle e Supervisão (edfxlhvpkydxyowauopx). Bucket privado technet-sst-documentos (20 MiB, formatos aprovados). Os registros e permissões continuam no Firebase. A Edge Function technet-sst-storage verifica o ID token Firebase pelo Google e a associação ativa no Firestore em cada operação. A configuração verify_jwt=false é necessária apenas porque os tokens pertencem ao Firebase; a própria função rejeita sessões inválidas antes de acessar o Storage. A chave privilegiada é fornecida pelo ambiente Supabase, nunca pelo frontend.

O bucket tem uma política RLS restritiva que bloqueia acesso direto dos papéis anon e authenticated, inclusive se outras políticas permissivas forem adicionadas futuramente. O acesso ocorre somente pela função com autorização SST. Os documentos antigos com links externos ou caminhos Firebase são preservados. Não são migrados automaticamente.

Deploy da função: `supabase functions deploy technet-sst-storage --no-verify-jwt --project-ref edfxlhvpkydxyowauopx` (verificar CLI e autenticação previamente). O código está em supabase/functions/technet-sst-storage/index.ts.
