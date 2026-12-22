import { sql } from "drizzle-orm";
import type { AppDatabase } from "./index";
import snapshot from "./wordpress-dec22.json";
import { brand } from "@/lib/brand";

const repair = "wordpress-2026-12-22";
const oldFooter = "Established in 2014, Faridabad, India. Leading manufacturer of hydraulic equipment, jigs, and fixtures.";

export async function repairDecemberImport(db: AppDatabase) {
  return db.transaction(async tx => {
    await tx.execute(sql`set local lock_timeout = '5s'`);
    await tx.execute(sql`set local statement_timeout = '15s'`);
    await tx.execute(sql`select pg_advisory_xact_lock(20261222, 395)`);
    // Identify the live copy by its CMS record and post unique to the .com sitemap.
    const target = await tx.execute(sql`select 1 from location_pages
      where id='d457805a-7b72-4390-9342-adfd3977c8ba' and legacy_id=17749
      and path='city/3-hp-industrial-hydraulic-power-pack-in-surat'
      and exists(select 1 from posts where path='single-box-paper-baling-press-machine-working-principle-benefits')`);
    if (!target.length) return "Skipped: live CMS identity not matched";
    await tx.execute(sql`create table if not exists cms_import_history (
      name text primary key, applied_at timestamptz default now(), snapshot jsonb not null
    )`);
    const done = await tx.execute(sql`select 1 from cms_import_history where name=${repair}`);
    if (done.length) return "Already applied";

    const before: Record<string, unknown> = {};
    const counts: Record<string, number> = {};
    for (const table of ["location_pages", "export_pages"] as const) {
      const name = sql.identifier(table);
      // Match the audited import text, leaving subsequent editor changes intact.
      const changed = await tx.execute(sql`
        with matches as (
          select p.id,p.seo_title,p.seo_description,p.updated_at,f.title,f.summary
          from ${name} p join jsonb_to_recordset(${JSON.stringify(snapshot.geo)}::jsonb)
          as f(id int,path text,prev text,hash text,title text,summary text)
          on p.path=f.path and p.legacy_id=f.id
          where p.status='published' and p.seo_title=f.prev and md5(p.seo_description)=f.hash
          for update of p
        )
        update ${name} p set seo_title=m.title,seo_description=m.summary,updated_at=now()
        from matches m where p.id=m.id returning p.id,m.seo_title,m.seo_description,m.updated_at`);
      before[table] = [...changed];
      counts[table] = changed.length;
    }
    const dates = await tx.execute(sql`
      with matches as (
        select p.id,p.published_at,f.stamp from posts p
        join jsonb_to_recordset(${JSON.stringify(snapshot.dates)}::jsonb)
        as f(id int,path text,stamp timestamptz) on p.path=f.path and p.legacy_id=f.id
        where p.status='published' and (p.published_at is null or
          f.stamp-p.published_at=interval '5 hours 30 minutes') for update of p
      )
      update posts p set published_at=m.stamp from matches m where p.id=m.id
      returning p.id,m.published_at`);
    before.dates = [...dates];
    counts.dates = dates.length;
    const settings = await tx.execute(sql`
      select c.business_hours,f.description,s.footer_text from contact_settings c
      join footer_settings f on f.id=c.id join site_settings s on s.id=c.id
      where c.id='default' for update`);
    before.settings = [...settings];
    await tx.execute(sql`update contact_settings set business_hours='Monday to Saturday, 9:00 AM – 6:00 PM',updated_at=now()
      where id='default' and trim(business_hours) in ('9-5','9:00 AM – 5:00 PM','9:00 AM - 5:00 PM')`);
    await tx.execute(sql`update footer_settings set description=${brand.footerText},updated_at=now()
      where id='default' and trim(description)=${oldFooter}`);
    await tx.execute(sql`update site_settings set footer_text=${brand.footerText},updated_at=now()
      where id='default' and trim(footer_text)=${oldFooter}`);

    const added = await tx.execute(sql`
      with pending as (
        select a.* from jsonb_to_recordset(${JSON.stringify(snapshot.articles)}::jsonb)
        as a(id int,path text,stamp timestamptz,title text,body text,excerpt text,cover int,size int)
        where not exists(select 1 from posts p where p.legacy_id=a.id or p.path=a.path
          or p.slug=a.path or lower(trim(p.title))=lower(trim(a.title)))
        and not exists(select 1 from routes r where r.path=a.path)
        and not exists(select 1 from redirects r where r.active and trim(both '/' from r.from_path)=a.path)
      ), covers as (
        insert into media(filename,mime_type,size,storage_key,url,folder)
        select distinct cover||'.webp','image/webp',size,'brand/wp-posts/'||cover||'.webp',
          '/brand/wp-posts/'||cover||'.webp','wordpress/posts' from pending
        returning id,storage_key
      ), articles as (
        insert into posts(title,slug,path,published_at,cover_media_id,excerpt,body,seo_title,
          seo_description,canonical_url,status,legacy_id,legacy_slug,legacy_url,legacy_type)
        select a.title,a.path,a.path,a.stamp,c.id,a.excerpt,a.body,a.title,left(a.excerpt,500),
          'https://jyotihydraulic.com/'||a.path||'/','published',a.id,a.path,
          'https://old.jyotihydraulic.com/'||a.path||'/','post'
        from pending a join covers c on c.storage_key='brand/wp-posts/'||a.cover||'.webp'
        returning id,path,cover_media_id
      ), registered as (
        insert into routes(path,kind,entity_id,status)
        select path,'post',id,'published' from articles returning entity_id
      )
      select a.* from articles a join registered r on r.entity_id=a.id`);
    before.added = [...added];
    counts.added = added.length;
    const conflicts = await tx.execute(sql`
      select f.path from jsonb_to_recordset(${JSON.stringify(snapshot.articles.map(({id,path})=>({id,path})))}::jsonb)
      as f(id int,path text) where not exists (
        select 1 from posts p where p.legacy_id=f.id and p.path=f.path and p.status='published'
      )`);
    before.conflicts = [...conflicts];
    await tx.execute(sql`insert into cms_import_history(name,snapshot) values
      (${repair},${JSON.stringify(before)}::jsonb)`);
    return { ...counts, skippedForReview: [...conflicts] };
  });
}
