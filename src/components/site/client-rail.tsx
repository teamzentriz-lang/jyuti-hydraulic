export function ClientRail({ clientLogos }: { clientLogos: { name: string; logo: string }[] }) {
  if (!clientLogos.length) return null;
  return (
    <section className="clients-rail category-clients" aria-labelledby="category-clients-title">
      <div className="site-container clients-rail__heading">
        <p className="eyebrow dark">Trusted across industries</p>
        <h2 id="category-clients-title">Our Clients</h2>
      </div>
      <div className="clients-rail__viewport">
        <div className="clients-rail__track">
          {[...clientLogos, ...clientLogos].map((client, index) => (
            <div
              className="client-logo"
              key={`${client.name}-${index}`}
              aria-hidden={index >= clientLogos.length}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={client.logo} loading="lazy"
                alt={index < clientLogos.length && !/^(?:logo|client|image)?$/i.test(client.name.trim()) ? client.name : ""}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
