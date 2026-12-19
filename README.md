# Vaquetes del Guinardó

[Obre la demo](https://arnaujunquera.github.io/vaquetes/). La versió publicada conté exemples inventats. Cada navegador conserva la seva còpia en local. Qualsevol visitant pot canviar de perfil. No hi introdueixis dades reals, rebuts ni extractes del grup.

## Prova ràpida

1. A **Demo · Canvia de perfil**, tria en Pol i envia una despesa.
2. Torna a la Laia, obre **Despeses** i aprova-la. Comprova l'historial a **Balanços**. Una altra persona d'Economia ha de revisar les despeses pròpies.
3. A **Balanços**, registra un Bizum ja fet d'un membre amb deute a un membre amb saldo a favor. Redueix tots dos imports pendents sense moure diners del banc.
4. A **Banc**, importa un fitxer de prova i revisa la selecció. Selecciona una entrada de quota per assignar-la al membre que l'ha pagat. **Reinicia la demo** esborra els canvis locals.

## Criteris comptables

Imports en cèntims. El saldo individual acumulat suma despeses aprovades, ajustos amb signe, moviments bancaris assignats i Bizums enviats, i resta els Bizums rebuts. Un saldo positiu és un deute del grup envers la persona. Els moviments pendents i rebutjats queden fora del càlcul. El filtre anual limita l'historial visible. El saldo personal actual i els límits de Bizum tenen en compte tots els exercicis.

* Registra les quotes i matrícules com a ajustos negatius per membre. Per corregir un apunt, registra un ajust compensatori amb el motiu i la referència original. No hi ha esborrat d'apunts.
* Registra el saldo inicial bancari una sola vegada, amb la categoria **Obertura**. Es compta al saldo i queda exclòs dels totals d'entrades i sortides. Els anys següents arrosseguen el saldo. El gràfic mostra el tancament mensual segons les dades carregades.
* Quan el banc rep una quota, assigna l'ingrés al membre. Quan el grup reemborsa una despesa, assigna la sortida. L'assignació és íntegra i única per moviment. No assignis les despeses directes del grup. No registris també un Bizum si ja has assignat el mateix pagament bancari.
* Importació XLSX, XLS i CSV UTF-8. Primer full, màxim 5 MB i 1.000 moviments. Utilitza Data, Concepte, Import amb signe o IN i OUT, i Categoria opcional. Dates DD/MM/AAAA, AAAA-MM-DD o dates Excel estàndard de 1900. S'ignora el saldo de l'extracte. Revisa els imports i les categories abans d'importar. Coincidències per data, concepte i import es desmarquen i es poden recuperar. Evita importacions simultànies. Contrasta el tancament amb el banc.
* Els registres de revisió inclouen responsable i hora. Els administradors gestionen perfils i comissions. Només la comissió **Economia** té accés global als moviments. L'administració pot modificar-ne la composició. Els membres veuen el directori i els seus apunts.

## Desenvolupament

Node 22.16 o posterior. Executa `npm ci`, `npm run dev`. Per publicar, `npm run build` genera docs/ per a GitHub Pages a main. Comprova que el directori no contingui fitxers privats. `npm test` prova el model i l'SQL amb PostgreSQL local PGlite i una simulació d'auth. Després de compilar la demo, `node ui.mjs` executa proves amb Microsoft Edge. Els fitxers de prova es generen en memòria.

## Activació privada amb Supabase

1. En un projecte nou, executa una vegada [schema.sql](supabase/schema.sql) i després [group.sql](supabase/group.sql) a l'editor SQL. Si ja havies instal·lat la versió inicial, executa només group.sql. Mantén club fora dels esquemes exposats. Habilita autenticació per correu i contrasenya amb confirmació obligatòria. Configura l'URL de retorn de la web i permet també la mateixa ruta amb ?recover=1 per recuperar la contrasenya. Per limitar altes externes també a Auth, restringeix els registres des de Supabase. L'aplicació comprova la llista de correus autoritzats i vincula cada perfil al primer compte confirmat.
2. Crea el perfil inicial dins l'editor privat, substituint les dades fictícies següents. No desis els correus al repositori.

```sql
insert into club.members(name,email,admin,teams)
values ('Nom de prova','exemple@example.org',true,array['Economia']);
```

3. Crea un fitxer local .env.local amb VITE_SUPABASE_URL i VITE_SUPABASE_KEY (clau pública publishable). Mai facis servir service_role, credencials del banc ni secrets a Vite. Torna a compilar, revisa docs/ i publica el canvi. A GitHub Pages els projectes del mateix propietari comparteixen origen. Per a dades reals, fes servir un domini propi aïllat i valida els permisos amb comptes de prova abans de carregar l'extracte.
4. Registra el primer compte i confirma el correu. A Membres autoritza cada correu abans del registre, i assigna almenys dues persones a Economia. El canvi de perfil i les dades locals desapareixen en activar Supabase. La demo no es migra.
5. Per als avisos manuals, configura RESEND_API_KEY i MAIL_FROM (remitent verificat) als secrets d'Edge Functions, i WEB_ORIGIN si canvies de domini. Desplega [notify](supabase/functions/notify/index.ts) amb la CLI de Supabase, amb `supabase functions deploy notify --no-verify-jwt`. La funció valida el token amb Auth getUser i comprova els permisos abans d'obtenir el destinatari. Prova l'enviament amb una bústia de prova. Els avisos s'envien des de la fitxa del membre o de Comissions (fins a 100 destinataris, cadascun rep un correu separat). Torna a desplegar notify si ja tenies la versió individual. No hi ha enviaments automàtics.
6. Verifica accés, recuperació i còpies de seguretat al projecte real abans de començar. La integració amb serveis externs queda pendent fins que es configurin.

## Grup i inventari

* A **Membres** dona d’alta un perfil de prova o autoritza el correu en producció. A **Comissions** l’administració pot crear una comissió i editar-ne els integrants. Es pot pertànyer a més d’una comissió. Economia i administració poden enviar avisos manuals.
* A **Inventari** registra cada unitat amb un codi diferent. Administració i Material poden donar d’alta instruments i material, modificar-ne la ubicació, prestar-los a un membre, marcar-los en reparació o donar-los de baixa. Per retornar un préstec, selecciona Disponible i desa la fitxa. Es conserva l’historial. Tots els membres poden consultar les fitxes i els canvis.
* La demo guarda els canvis al navegador. No s’han importat registres del grup ni s’han enviat correus reals.
