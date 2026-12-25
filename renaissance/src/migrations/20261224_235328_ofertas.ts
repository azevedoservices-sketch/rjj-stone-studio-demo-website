import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_contribuicoes_forma" AS ENUM('zelle', 'cheque', 'dinheiro', 'cartao', 'banco', 'outro');
  CREATE TYPE "public"."enum_contribuicoes_idioma" AS ENUM('pt', 'en', 'es');
  CREATE TYPE "public"."enum_contribuicoes_situacao" AS ENUM('paga', 'parcial', 'reembolsada', 'contestada', 'anulada');
  CREATE TYPE "public"."enum_contribuicoes_envio" AS ENUM('fila', 'enviado', 'falhou', 'sem-email');
  CREATE TYPE "public"."enum_fundos_tipo" AS ENUM('oferta', 'pagamento');
  ALTER TYPE "public"."enum_users_roles" ADD VALUE 'tesouraria' BEFORE 'viewer';
  CREATE TABLE "contribuicoes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"email" varchar,
  	"valor" numeric NOT NULL,
  	"fundo_id" integer,
  	"forma" "enum_contribuicoes_forma" DEFAULT 'zelle' NOT NULL,
  	"pago_em" timestamp(3) with time zone NOT NULL,
  	"idioma" "enum_contribuicoes_idioma" DEFAULT 'pt',
  	"situacao" "enum_contribuicoes_situacao" DEFAULT 'paga',
  	"notas" varchar,
  	"fundo_nome" varchar,
  	"tipo" varchar,
  	"ritmo" varchar,
  	"reembolsado" numeric DEFAULT 0,
  	"envio" "enum_contribuicoes_envio",
  	"tentativas" numeric,
  	"proxima" timestamp(3) with time zone,
  	"chave" varchar,
  	"intencao" varchar,
  	"marca" varchar,
  	"recibo" varchar,
  	"cliente" varchar,
  	"assinatura" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fundos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"tipo" "enum_fundos_tipo" DEFAULT 'oferta' NOT NULL,
  	"preco" numeric,
  	"ativo" boolean DEFAULT true,
  	"ordem" numeric DEFAULT 100,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fundos_locales" (
  	"nome" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "ofertas" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"aberta" boolean DEFAULT false,
  	"nome_legal" varchar,
  	"ein" varchar,
  	"texto_conferido" boolean DEFAULT false,
  	"taxa_percentual" numeric DEFAULT 2.9,
  	"taxa_fixa" numeric DEFAULT 30,
  	"zelle_texto" varchar,
  	"zelle_confirmado" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "contribuicoes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "fundos_id" integer;
  ALTER TABLE "contribuicoes" ADD CONSTRAINT "contribuicoes_fundo_id_fundos_id_fk" FOREIGN KEY ("fundo_id") REFERENCES "public"."fundos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fundos_locales" ADD CONSTRAINT "fundos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."fundos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "contribuicoes_fundo_idx" ON "contribuicoes" USING btree ("fundo_id");
  CREATE INDEX "contribuicoes_pago_em_idx" ON "contribuicoes" USING btree ("pago_em");
  CREATE INDEX "contribuicoes_envio_idx" ON "contribuicoes" USING btree ("envio");
  CREATE UNIQUE INDEX "contribuicoes_chave_idx" ON "contribuicoes" USING btree ("chave");
  CREATE INDEX "contribuicoes_intencao_idx" ON "contribuicoes" USING btree ("intencao");
  CREATE INDEX "contribuicoes_marca_idx" ON "contribuicoes" USING btree ("marca");
  CREATE UNIQUE INDEX "contribuicoes_recibo_idx" ON "contribuicoes" USING btree ("recibo");
  CREATE INDEX "contribuicoes_updated_at_idx" ON "contribuicoes" USING btree ("updated_at");
  CREATE INDEX "contribuicoes_created_at_idx" ON "contribuicoes" USING btree ("created_at");
  CREATE UNIQUE INDEX "fundos_slug_idx" ON "fundos" USING btree ("slug");
  CREATE INDEX "fundos_updated_at_idx" ON "fundos" USING btree ("updated_at");
  CREATE INDEX "fundos_created_at_idx" ON "fundos" USING btree ("created_at");
  CREATE UNIQUE INDEX "fundos_locales_locale_parent_id_unique" ON "fundos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "fundos_locales_parent_id_idx" ON "fundos_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contribuicoes_fk" FOREIGN KEY ("contribuicoes_id") REFERENCES "public"."contribuicoes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fundos_fk" FOREIGN KEY ("fundos_id") REFERENCES "public"."fundos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_contribuicoes_id_idx" ON "payload_locked_documents_rels" USING btree ("contribuicoes_id");
  CREATE INDEX "payload_locked_documents_rels_fundos_id_idx" ON "payload_locked_documents_rels" USING btree ("fundos_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "contribuicoes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fundos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fundos_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ofertas" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "contribuicoes" CASCADE;
  DROP TABLE "fundos" CASCADE;
  DROP TABLE "fundos_locales" CASCADE;
  DROP TABLE "ofertas" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_contribuicoes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_fundos_fk";
  
  ALTER TABLE "users_roles" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_roles";
  CREATE TYPE "public"."enum_users_roles" AS ENUM('owner', 'editor', 'pastoral', 'viewer');
  ALTER TABLE "users_roles" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_roles" USING "value"::"public"."enum_users_roles";
  DROP INDEX "payload_locked_documents_rels_contribuicoes_id_idx";
  DROP INDEX "payload_locked_documents_rels_fundos_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "contribuicoes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "fundos_id";
  DROP TYPE "public"."enum_contribuicoes_forma";
  DROP TYPE "public"."enum_contribuicoes_idioma";
  DROP TYPE "public"."enum_contribuicoes_situacao";
  DROP TYPE "public"."enum_contribuicoes_envio";
  DROP TYPE "public"."enum_fundos_tipo";`)
}
