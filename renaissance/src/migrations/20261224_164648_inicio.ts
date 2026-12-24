import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."_locales" AS ENUM('pt', 'en', 'es');
  CREATE TYPE "public"."enum_cultos_dia" AS ENUM('0', '1', '2', '3', '4', '5', '6');
  CREATE TYPE "public"."enum_mudancas_tipo" AS ENUM('confirmar', 'cancelar', 'horario', 'local');
  CREATE TYPE "public"."enum_eventos_tipo" AS ENUM('evento', 'aviso');
  CREATE TYPE "public"."enum_media_permissao" AS ENUM('pendente', 'concedida', 'retirada');
  CREATE TYPE "public"."enum_ministerios_tipo" AS ENUM('ministerio', 'grupo');
  CREATE TYPE "public"."enum_perguntas_temas" AS ENUM('sozinho', 'familia', 'criancas', 'acessibilidade', 'conhecer');
  CREATE TYPE "public"."enum_contatos_situacao" AS ENUM('novo', 'andamento', 'concluido');
  CREATE TYPE "public"."enum_oracoes_situacao" AS ENUM('novo', 'lido', 'orado');
  CREATE TYPE "public"."enum_users_roles" AS ENUM('owner', 'editor', 'pastoral', 'viewer');
  CREATE TABLE "cultos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"dia" "enum_cultos_dia" NOT NULL,
  	"hora" varchar NOT NULL,
  	"minutos" numeric,
  	"de" varchar,
  	"ate" varchar,
  	"confirmado" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "mudancas" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"culto_id" integer NOT NULL,
  	"data" varchar NOT NULL,
  	"tipo" "enum_mudancas_tipo" NOT NULL,
  	"hora" varchar,
  	"rua" varchar,
  	"unidade" varchar,
  	"cidade" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "eventos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"tipo" "enum_eventos_tipo" DEFAULT 'evento' NOT NULL,
  	"inicio" timestamp(3) with time zone NOT NULL,
  	"fim" timestamp(3) with time zone NOT NULL,
  	"local" varchar,
  	"foto_id" integer,
  	"publicacao_conferido" boolean DEFAULT false,
  	"publicacao_aprovado" boolean DEFAULT false,
  	"publicacao_de" timestamp(3) with time zone,
  	"publicacao_ate" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "eventos_locales" (
  	"titulo" varchar NOT NULL,
  	"texto" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "mensagens" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titulo" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"ordem" numeric DEFAULT 100,
  	"pregador" varchar NOT NULL,
  	"serie" varchar,
  	"video" varchar NOT NULL,
  	"duracao" varchar,
  	"foto_id" integer NOT NULL,
  	"foco" varchar,
  	"transcricao" varchar,
  	"transcricao_revisada" boolean DEFAULT false,
  	"publicacao_conferido" boolean DEFAULT false,
  	"publicacao_aprovado" boolean DEFAULT false,
  	"publicacao_de" timestamp(3) with time zone,
  	"publicacao_ate" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "mensagens_locales" (
  	"resumo" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "mensagens_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "momentos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"foto_id" integer NOT NULL,
  	"foco" varchar,
  	"ordem" numeric DEFAULT 100,
  	"publicacao_conferido" boolean DEFAULT false,
  	"publicacao_aprovado" boolean DEFAULT false,
  	"publicacao_de" timestamp(3) with time zone,
  	"publicacao_ate" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"permissao" "enum_media_permissao" DEFAULT 'pendente' NOT NULL,
  	"menores" boolean DEFAULT false,
  	"autorizacao_responsaveis" boolean DEFAULT false,
  	"nota_permissao" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_small_url" varchar,
  	"sizes_small_width" numeric,
  	"sizes_small_height" numeric,
  	"sizes_small_mime_type" varchar,
  	"sizes_small_filesize" numeric,
  	"sizes_small_filename" varchar
  );
  
  CREATE TABLE "media_locales" (
  	"alt" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "ministerios" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"ordem" numeric DEFAULT 100,
  	"tipo" "enum_ministerios_tipo" DEFAULT 'ministerio' NOT NULL,
  	"foto_id" integer,
  	"publicacao_conferido" boolean DEFAULT false,
  	"publicacao_aprovado" boolean DEFAULT false,
  	"publicacao_de" timestamp(3) with time zone,
  	"publicacao_ate" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ministerios_locales" (
  	"titulo" varchar NOT NULL,
  	"texto" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "perguntas_temas" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_perguntas_temas",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "perguntas" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"ordem" numeric DEFAULT 100,
  	"confirmada" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "perguntas_locales" (
  	"pergunta" varchar NOT NULL,
  	"resposta" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "passos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"ordem" numeric DEFAULT 100,
  	"falta" varchar,
  	"foto_id" integer,
  	"confirmado" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "passos_locales" (
  	"titulo" varchar NOT NULL,
  	"texto" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "contatos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar,
  	"forma" varchar,
  	"contato" varchar,
  	"mensagem" varchar,
  	"sms" boolean,
  	"whatsapp" boolean,
  	"idioma" varchar,
  	"situacao" "enum_contatos_situacao" DEFAULT 'novo',
  	"notas" varchar,
  	"chave" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "contatos_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "oracoes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"pedido" varchar,
  	"resposta" boolean,
  	"nome" varchar,
  	"contato" varchar,
  	"idioma" varchar,
  	"situacao" "enum_oracoes_situacao" DEFAULT 'novo',
  	"apagar_em" timestamp(3) with time zone,
  	"chave" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "users_roles" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_users_roles",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "users_mfa_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"sid" varchar
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar,
  	"mfa_enabled" boolean DEFAULT false,
  	"mfa_secret" varchar,
  	"mfa_last" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "avisos_equipe" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tipo" varchar,
  	"situacao" varchar,
  	"tentativas" numeric DEFAULT 0,
  	"erro" varchar,
  	"proxima" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "historico" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"quem" varchar,
  	"acao" varchar,
  	"onde" varchar,
  	"registro" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "limites" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"chave" varchar NOT NULL,
  	"total" numeric,
  	"ate" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"cultos_id" integer,
  	"mudancas_id" integer,
  	"eventos_id" integer,
  	"mensagens_id" integer,
  	"momentos_id" integer,
  	"media_id" integer,
  	"ministerios_id" integer,
  	"perguntas_id" integer,
  	"passos_id" integer,
  	"contatos_id" integer,
  	"oracoes_id" integer,
  	"users_id" integer,
  	"avisos_equipe_id" integer,
  	"historico_id" integer,
  	"limites_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "igreja_festas" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"de" varchar NOT NULL,
  	"ate" varchar NOT NULL
  );
  
  CREATE TABLE "igreja" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"endereco_rua" varchar,
  	"endereco_unidade" varchar,
  	"endereco_cidade" varchar,
  	"endereco_confirmado" boolean DEFAULT false,
  	"telefone_numero" varchar,
  	"telefone_confirmado" boolean DEFAULT false,
  	"foto_entrada_foto_id" integer,
  	"foto_entrada_porta_x" numeric,
  	"foto_entrada_porta_y" numeric,
  	"foto_entrada_confirmado" boolean DEFAULT false,
  	"porta_confirmado" boolean DEFAULT false,
  	"estacionamento_confirmado" boolean DEFAULT false,
  	"acessivel_confirmado" boolean DEFAULT false,
  	"retrato_foto_id" integer,
  	"retrato_foco" varchar,
  	"retrato_confirmado" boolean DEFAULT false,
  	"mensagem_pastor_nome" varchar,
  	"mensagem_pastor_assinatura_id" integer,
  	"mensagem_pastor_video" varchar,
  	"mensagem_pastor_transcricao" varchar,
  	"mensagem_pastor_confirmado" boolean DEFAULT false,
  	"sobre_confirmado" boolean DEFAULT false,
  	"ingles" boolean DEFAULT false,
  	"espanhol" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "igreja_locales" (
  	"porta_texto" varchar,
  	"estacionamento_texto" varchar,
  	"acessivel_texto" varchar,
  	"mensagem_pastor_texto" varchar,
  	"mensagem_pastor_funcao" varchar,
  	"sobre_texto" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "ao_vivo" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"ligado" boolean DEFAULT false,
  	"video" varchar,
  	"ate" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "formularios" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"privacidade_aprovada" boolean DEFAULT false,
  	"conexao" boolean DEFAULT false,
  	"oracao" boolean DEFAULT false,
  	"dias" numeric DEFAULT 90 NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "formularios_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  ALTER TABLE "mudancas" ADD CONSTRAINT "mudancas_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "eventos" ADD CONSTRAINT "eventos_foto_id_media_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "eventos_locales" ADD CONSTRAINT "eventos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."eventos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_foto_id_media_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "mensagens_locales" ADD CONSTRAINT "mensagens_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."mensagens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "mensagens_texts" ADD CONSTRAINT "mensagens_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."mensagens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "momentos" ADD CONSTRAINT "momentos_foto_id_media_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media_locales" ADD CONSTRAINT "media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ministerios" ADD CONSTRAINT "ministerios_foto_id_media_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ministerios_locales" ADD CONSTRAINT "ministerios_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "perguntas_temas" ADD CONSTRAINT "perguntas_temas_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."perguntas"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "perguntas_locales" ADD CONSTRAINT "perguntas_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."perguntas"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "passos" ADD CONSTRAINT "passos_foto_id_media_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "passos_locales" ADD CONSTRAINT "passos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."passos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contatos_texts" ADD CONSTRAINT "contatos_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."contatos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_roles" ADD CONSTRAINT "users_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_mfa_sessions" ADD CONSTRAINT "users_mfa_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cultos_fk" FOREIGN KEY ("cultos_id") REFERENCES "public"."cultos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_mudancas_fk" FOREIGN KEY ("mudancas_id") REFERENCES "public"."mudancas"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_eventos_fk" FOREIGN KEY ("eventos_id") REFERENCES "public"."eventos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_mensagens_fk" FOREIGN KEY ("mensagens_id") REFERENCES "public"."mensagens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_momentos_fk" FOREIGN KEY ("momentos_id") REFERENCES "public"."momentos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ministerios_fk" FOREIGN KEY ("ministerios_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_perguntas_fk" FOREIGN KEY ("perguntas_id") REFERENCES "public"."perguntas"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_passos_fk" FOREIGN KEY ("passos_id") REFERENCES "public"."passos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contatos_fk" FOREIGN KEY ("contatos_id") REFERENCES "public"."contatos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_oracoes_fk" FOREIGN KEY ("oracoes_id") REFERENCES "public"."oracoes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_avisos_equipe_fk" FOREIGN KEY ("avisos_equipe_id") REFERENCES "public"."avisos_equipe"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_historico_fk" FOREIGN KEY ("historico_id") REFERENCES "public"."historico"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_limites_fk" FOREIGN KEY ("limites_id") REFERENCES "public"."limites"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "igreja_festas" ADD CONSTRAINT "igreja_festas_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."igreja"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "igreja" ADD CONSTRAINT "igreja_foto_entrada_foto_id_media_id_fk" FOREIGN KEY ("foto_entrada_foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "igreja" ADD CONSTRAINT "igreja_retrato_foto_id_media_id_fk" FOREIGN KEY ("retrato_foto_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "igreja" ADD CONSTRAINT "igreja_mensagem_pastor_assinatura_id_media_id_fk" FOREIGN KEY ("mensagem_pastor_assinatura_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "igreja_locales" ADD CONSTRAINT "igreja_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."igreja"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "formularios_texts" ADD CONSTRAINT "formularios_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."formularios"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "cultos_slug_idx" ON "cultos" USING btree ("slug");
  CREATE INDEX "cultos_updated_at_idx" ON "cultos" USING btree ("updated_at");
  CREATE INDEX "cultos_created_at_idx" ON "cultos" USING btree ("created_at");
  CREATE INDEX "mudancas_culto_idx" ON "mudancas" USING btree ("culto_id");
  CREATE INDEX "mudancas_updated_at_idx" ON "mudancas" USING btree ("updated_at");
  CREATE INDEX "mudancas_created_at_idx" ON "mudancas" USING btree ("created_at");
  CREATE UNIQUE INDEX "culto_data_idx" ON "mudancas" USING btree ("culto_id","data");
  CREATE UNIQUE INDEX "eventos_slug_idx" ON "eventos" USING btree ("slug");
  CREATE INDEX "eventos_foto_idx" ON "eventos" USING btree ("foto_id");
  CREATE INDEX "eventos_updated_at_idx" ON "eventos" USING btree ("updated_at");
  CREATE INDEX "eventos_created_at_idx" ON "eventos" USING btree ("created_at");
  CREATE UNIQUE INDEX "eventos_locales_locale_parent_id_unique" ON "eventos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "eventos_locales_parent_id_idx" ON "eventos_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "mensagens_slug_idx" ON "mensagens" USING btree ("slug");
  CREATE INDEX "mensagens_foto_idx" ON "mensagens" USING btree ("foto_id");
  CREATE INDEX "mensagens_updated_at_idx" ON "mensagens" USING btree ("updated_at");
  CREATE INDEX "mensagens_created_at_idx" ON "mensagens" USING btree ("created_at");
  CREATE UNIQUE INDEX "mensagens_locales_locale_parent_id_unique" ON "mensagens_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "mensagens_locales_parent_id_idx" ON "mensagens_locales" USING btree ("_parent_id");
  CREATE INDEX "mensagens_texts_order_parent" ON "mensagens_texts" USING btree ("order","parent_id");
  CREATE INDEX "momentos_foto_idx" ON "momentos" USING btree ("foto_id");
  CREATE INDEX "momentos_updated_at_idx" ON "momentos" USING btree ("updated_at");
  CREATE INDEX "momentos_created_at_idx" ON "momentos" USING btree ("created_at");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_small_sizes_small_filename_idx" ON "media" USING btree ("sizes_small_filename");
  CREATE UNIQUE INDEX "media_locales_locale_parent_id_unique" ON "media_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "media_locales_parent_id_idx" ON "media_locales" USING btree ("_parent_id");
  CREATE INDEX "ministerios_foto_idx" ON "ministerios" USING btree ("foto_id");
  CREATE INDEX "ministerios_updated_at_idx" ON "ministerios" USING btree ("updated_at");
  CREATE INDEX "ministerios_created_at_idx" ON "ministerios" USING btree ("created_at");
  CREATE UNIQUE INDEX "ministerios_locales_locale_parent_id_unique" ON "ministerios_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "ministerios_locales_parent_id_idx" ON "ministerios_locales" USING btree ("_parent_id");
  CREATE INDEX "perguntas_temas_order_idx" ON "perguntas_temas" USING btree ("order");
  CREATE INDEX "perguntas_temas_parent_idx" ON "perguntas_temas" USING btree ("parent_id");
  CREATE UNIQUE INDEX "perguntas_slug_idx" ON "perguntas" USING btree ("slug");
  CREATE INDEX "perguntas_updated_at_idx" ON "perguntas" USING btree ("updated_at");
  CREATE INDEX "perguntas_created_at_idx" ON "perguntas" USING btree ("created_at");
  CREATE UNIQUE INDEX "perguntas_locales_locale_parent_id_unique" ON "perguntas_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "perguntas_locales_parent_id_idx" ON "perguntas_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "passos_slug_idx" ON "passos" USING btree ("slug");
  CREATE INDEX "passos_foto_idx" ON "passos" USING btree ("foto_id");
  CREATE INDEX "passos_updated_at_idx" ON "passos" USING btree ("updated_at");
  CREATE INDEX "passos_created_at_idx" ON "passos" USING btree ("created_at");
  CREATE UNIQUE INDEX "passos_locales_locale_parent_id_unique" ON "passos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "passos_locales_parent_id_idx" ON "passos_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "contatos_chave_idx" ON "contatos" USING btree ("chave");
  CREATE INDEX "contatos_updated_at_idx" ON "contatos" USING btree ("updated_at");
  CREATE INDEX "contatos_created_at_idx" ON "contatos" USING btree ("created_at");
  CREATE INDEX "contatos_texts_order_parent" ON "contatos_texts" USING btree ("order","parent_id");
  CREATE INDEX "oracoes_apagar_em_idx" ON "oracoes" USING btree ("apagar_em");
  CREATE UNIQUE INDEX "oracoes_chave_idx" ON "oracoes" USING btree ("chave");
  CREATE INDEX "oracoes_updated_at_idx" ON "oracoes" USING btree ("updated_at");
  CREATE INDEX "oracoes_created_at_idx" ON "oracoes" USING btree ("created_at");
  CREATE INDEX "users_roles_order_idx" ON "users_roles" USING btree ("order");
  CREATE INDEX "users_roles_parent_idx" ON "users_roles" USING btree ("parent_id");
  CREATE INDEX "users_mfa_sessions_order_idx" ON "users_mfa_sessions" USING btree ("_order");
  CREATE INDEX "users_mfa_sessions_parent_id_idx" ON "users_mfa_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "avisos_equipe_proxima_idx" ON "avisos_equipe" USING btree ("proxima");
  CREATE INDEX "avisos_equipe_updated_at_idx" ON "avisos_equipe" USING btree ("updated_at");
  CREATE INDEX "avisos_equipe_created_at_idx" ON "avisos_equipe" USING btree ("created_at");
  CREATE INDEX "historico_updated_at_idx" ON "historico" USING btree ("updated_at");
  CREATE INDEX "historico_created_at_idx" ON "historico" USING btree ("created_at");
  CREATE UNIQUE INDEX "limites_chave_idx" ON "limites" USING btree ("chave");
  CREATE INDEX "limites_ate_idx" ON "limites" USING btree ("ate");
  CREATE INDEX "limites_updated_at_idx" ON "limites" USING btree ("updated_at");
  CREATE INDEX "limites_created_at_idx" ON "limites" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_cultos_id_idx" ON "payload_locked_documents_rels" USING btree ("cultos_id");
  CREATE INDEX "payload_locked_documents_rels_mudancas_id_idx" ON "payload_locked_documents_rels" USING btree ("mudancas_id");
  CREATE INDEX "payload_locked_documents_rels_eventos_id_idx" ON "payload_locked_documents_rels" USING btree ("eventos_id");
  CREATE INDEX "payload_locked_documents_rels_mensagens_id_idx" ON "payload_locked_documents_rels" USING btree ("mensagens_id");
  CREATE INDEX "payload_locked_documents_rels_momentos_id_idx" ON "payload_locked_documents_rels" USING btree ("momentos_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_ministerios_id_idx" ON "payload_locked_documents_rels" USING btree ("ministerios_id");
  CREATE INDEX "payload_locked_documents_rels_perguntas_id_idx" ON "payload_locked_documents_rels" USING btree ("perguntas_id");
  CREATE INDEX "payload_locked_documents_rels_passos_id_idx" ON "payload_locked_documents_rels" USING btree ("passos_id");
  CREATE INDEX "payload_locked_documents_rels_contatos_id_idx" ON "payload_locked_documents_rels" USING btree ("contatos_id");
  CREATE INDEX "payload_locked_documents_rels_oracoes_id_idx" ON "payload_locked_documents_rels" USING btree ("oracoes_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_avisos_equipe_id_idx" ON "payload_locked_documents_rels" USING btree ("avisos_equipe_id");
  CREATE INDEX "payload_locked_documents_rels_historico_id_idx" ON "payload_locked_documents_rels" USING btree ("historico_id");
  CREATE INDEX "payload_locked_documents_rels_limites_id_idx" ON "payload_locked_documents_rels" USING btree ("limites_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "igreja_festas_order_idx" ON "igreja_festas" USING btree ("_order");
  CREATE INDEX "igreja_festas_parent_id_idx" ON "igreja_festas" USING btree ("_parent_id");
  CREATE INDEX "igreja_foto_entrada_foto_entrada_foto_idx" ON "igreja" USING btree ("foto_entrada_foto_id");
  CREATE INDEX "igreja_retrato_retrato_foto_idx" ON "igreja" USING btree ("retrato_foto_id");
  CREATE INDEX "igreja_mensagem_pastor_mensagem_pastor_assinatura_idx" ON "igreja" USING btree ("mensagem_pastor_assinatura_id");
  CREATE UNIQUE INDEX "igreja_locales_locale_parent_id_unique" ON "igreja_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "igreja_locales_parent_id_idx" ON "igreja_locales" USING btree ("_parent_id");
  CREATE INDEX "formularios_texts_order_parent" ON "formularios_texts" USING btree ("order","parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "cultos" CASCADE;
  DROP TABLE "mudancas" CASCADE;
  DROP TABLE "eventos" CASCADE;
  DROP TABLE "eventos_locales" CASCADE;
  DROP TABLE "mensagens" CASCADE;
  DROP TABLE "mensagens_locales" CASCADE;
  DROP TABLE "mensagens_texts" CASCADE;
  DROP TABLE "momentos" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "media_locales" CASCADE;
  DROP TABLE "ministerios" CASCADE;
  DROP TABLE "ministerios_locales" CASCADE;
  DROP TABLE "perguntas_temas" CASCADE;
  DROP TABLE "perguntas" CASCADE;
  DROP TABLE "perguntas_locales" CASCADE;
  DROP TABLE "passos" CASCADE;
  DROP TABLE "passos_locales" CASCADE;
  DROP TABLE "contatos" CASCADE;
  DROP TABLE "contatos_texts" CASCADE;
  DROP TABLE "oracoes" CASCADE;
  DROP TABLE "users_roles" CASCADE;
  DROP TABLE "users_mfa_sessions" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "avisos_equipe" CASCADE;
  DROP TABLE "historico" CASCADE;
  DROP TABLE "limites" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "igreja_festas" CASCADE;
  DROP TABLE "igreja" CASCADE;
  DROP TABLE "igreja_locales" CASCADE;
  DROP TABLE "ao_vivo" CASCADE;
  DROP TABLE "formularios" CASCADE;
  DROP TABLE "formularios_texts" CASCADE;
  DROP TYPE "public"."_locales";
  DROP TYPE "public"."enum_cultos_dia";
  DROP TYPE "public"."enum_mudancas_tipo";
  DROP TYPE "public"."enum_eventos_tipo";
  DROP TYPE "public"."enum_media_permissao";
  DROP TYPE "public"."enum_ministerios_tipo";
  DROP TYPE "public"."enum_perguntas_temas";
  DROP TYPE "public"."enum_contatos_situacao";
  DROP TYPE "public"."enum_oracoes_situacao";
  DROP TYPE "public"."enum_users_roles";`)
}
