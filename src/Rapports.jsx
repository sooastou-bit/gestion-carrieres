
import { useEffect, useMemo, useState } from "react";

const lire = (cle) => {
  try {
    const valeur = JSON.parse(localStorage.getItem(cle) || "[]");
    return Array.isArray(valeur) ? valeur : [];
  } catch {
    return [];
  }
};

const normaliser = (valeur) =>
  String(valeur || "").trim().toLocaleLowerCase("fr");

function nomPointeur(p) {
  return typeof p === "string" ? p : p?.nom || "";
}

function Rapports() {
  const [carrieres, setCarrieres] = useState(() => lire("carrieres"));
  const [secteurs, setSecteurs] = useState(() =>
    lire("organisationPointeurs")
  );
  const [mouvements, setMouvements] = useState(() =>
    lire("mouvementsPointeurs")
  );
  const [recherche, setRecherche] = useState("");
  const [region, setRegion] = useState("Toutes");

  useEffect(() => {
    const actualiser = () => {
      setCarrieres(lire("carrieres"));
      setSecteurs(lire("organisationPointeurs"));
      setMouvements(lire("mouvementsPointeurs"));
    };

    window.addEventListener("focus", actualiser);
    window.addEventListener("storage", actualiser);
    window.addEventListener("carrieres-updated", actualiser);
    window.addEventListener("pointeurs-updated", actualiser);
    window.addEventListener("mouvements-updated", actualiser);

    return () => {
      window.removeEventListener("focus", actualiser);
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("carrieres-updated", actualiser);
      window.removeEventListener("pointeurs-updated", actualiser);
      window.removeEventListener("mouvements-updated", actualiser);
    };
  }, []);

  const societes = useMemo(
    () =>
      new Set(
        carrieres
          .map((c) => normaliser(c.societe))
          .filter(Boolean)
      ),
    [carrieres]
  );

  const pointeurs = useMemo(() => {
    const noms = new Set();

    secteurs.forEach((secteur) => {
      (secteur.pointeurs || []).forEach((p) => {
        const nom = nomPointeur(p);
        if (normaliser(nom)) noms.add(normaliser(nom));
      });
    });

    return noms;
  }, [secteurs]);

  const regions = useMemo(() => {
    return [
      ...new Set(
        carrieres.map((c) => c.region).filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b, "fr"));
  }, [carrieres]);

  const carrieresFiltrees = useMemo(() => {
    return carrieres.filter((c) => {
      const texte = [
        c.nom,
        c.societe,
        c.commune,
        c.departement,
        c.region,
        c.referenceAutorisation,
      ]
        .join(" ")
        .toLocaleLowerCase("fr");

      const correspondRecherche = texte.includes(
        recherche.toLocaleLowerCase("fr")
      );

      const correspondRegion =
        region === "Toutes" || c.region === region;

      return correspondRecherche && correspondRegion;
    });
  }, [carrieres, recherche, region]);

  const mouvementsAttente = mouvements.filter(
    (m) => m.statut === "En attente"
  ).length;

  const mouvementsAcceptes = mouvements.filter(
    (m) => m.statut === "Accepté"
  ).length;

  const mouvementsRefuses = mouvements.filter(
    (m) => m.statut === "Refusé"
  ).length;

  const repartitionCommunes = useMemo(() => {
    const groupes = {};

    carrieres.forEach((c) => {
      const commune = c.commune || "Non renseignée";
      groupes[commune] = (groupes[commune] || 0) + 1;
    });

    return Object.entries(groupes).sort((a, b) => b[1] - a[1]);
  }, [carrieres]);

  const exporterCSV = () => {
    const colonnes = [
      "Carrière",
      "Société",
      "Région",
      "Département",
      "Commune",
      "Référence autorisation",
      "Date délivrance",
      "Date expiration",
      "Substance",
      "Superficie",
    ];

    const lignes = carrieresFiltrees.map((c) => [
      c.nom,
      c.societe,
      c.region,
      c.departement,
      c.commune,
      c.referenceAutorisation,
      c.dateDelivrance,
      c.dateExpiration,
      c.substance,
      c.superficie,
    ]);

    const contenu = [colonnes, ...lignes]
      .map((ligne) =>
        ligne
          .map((valeur) =>
            `"${String(valeur || "").replace(/"/g, '""')}"`
          )
          .join(";")
      )
      .join("\n");

    const fichier = new Blob(
      ["\uFEFF" + contenu],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(fichier);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = "rapport_carrieres_thies.csv";
    lien.click();
    URL.revokeObjectURL(url);
  };

  const carte = {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "11px",
    padding: "17px",
  };

  const bouton = {
    border: "none",
    borderRadius: "7px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 600,
  };

  return (
    <section className="dashboard">
      <div className="section-heading">
        <div>
          <h2>Rapports et statistiques</h2>
          <p>État général des carrières et suivi des mouvements.</p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
          gap: "14px",
          marginBottom: "22px",
        }}
      >
        {[
          ["Carrières", carrieres.length, "◈"],
          ["Sociétés", societes.size, "▤"],
          ["Pointeurs", pointeurs.size, "♙"],
          ["Zones organisées", secteurs.length, "⌖"],
        ].map(([titre, nombre, icone]) => (
          <div className="stat-card" key={titre}>
            <div className="stat-icon blue">{icone}</div>
            <span>{titre}</span>
            <strong>{nombre}</strong>
            <small>Données enregistrées</small>
          </div>
        ))}
      </div>

      <div style={carte}>
        <h3 style={{ marginTop: 0 }}>Suivi des mouvements</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
            gap: "12px",
          }}
        >
          {[
            ["En attente", mouvementsAttente, "#b45309", "#fef3c7"],
            ["Acceptés", mouvementsAcceptes, "#166534", "#dcfce7"],
            ["Refusés", mouvementsRefuses, "#b91c1c", "#fee2e2"],
          ].map(([titre, nombre, couleur, fond]) => (
            <div
              key={titre}
              style={{
                background: fond,
                borderRadius: "9px",
                padding: "15px",
                color: couleur,
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 600 }}>
                {titre}
              </div>
              <strong style={{ fontSize: "26px" }}>{nombre}</strong>
            </div>
          ))}
        </div>
      </div>

      <div style={{ ...carte, marginTop: "18px" }}>
        <h3 style={{ marginTop: 0 }}>Répartition des carrières par commune</h3>

        {repartitionCommunes.length === 0 ? (
          <p>Aucune carrière enregistrée.</p>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {repartitionCommunes.map(([commune, nombre]) => (
              <div key={commune}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "10px",
                    fontSize: "13px",
                    marginBottom: "5px",
                  }}
                >
                  <strong>{commune}</strong>
                  <span>{nombre} carrière(s)</span>
                </div>
                <div
                  style={{
                    height: "9px",
                    background: "#e2e8f0",
                    borderRadius: "10px",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${(nombre / carrieres.length) * 100}%`,
                      background: "#16834A",
                      borderRadius: "10px",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ ...carte, marginTop: "18px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>État détaillé des carrières</h3>
            <p style={{ color: "#64748b", fontSize: "13px" }}>
              {carrieresFiltrees.length} carrière(s) affichée(s)
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              onClick={exporterCSV}
              style={{
                ...bouton,
                background: "#16834A",
                color: "white",
              }}
            >
              Exporter CSV
            </button>

            <button
              onClick={() => window.print()}
              style={{
                ...bouton,
                background: "#e2e8f0",
                color: "#334155",
              }}
            >
              Imprimer
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
            gap: "10px",
            margin: "15px 0",
          }}
        >
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher une carrière..."
            style={{
              padding: "10px",
              border: "1px solid #cbd5e1",
              borderRadius: "7px",
            }}
          />

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            style={{
              padding: "10px",
              border: "1px solid #cbd5e1",
              borderRadius: "7px",
            }}
          >
            <option value="Toutes">Toutes les régions</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "13px",
              minWidth: "750px",
            }}
          >
            <thead>
              <tr style={{ background: "#f1f5f9", textAlign: "left" }}>
                {[
                  "Carrière",
                  "Société",
                  "Région",
                  "Département",
                  "Commune",
                  "Autorisation",
                ].map((titre) => (
                  <th key={titre} style={{ padding: "11px" }}>
                    {titre}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {carrieresFiltrees.map((c) => (
                <tr key={c.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                  {[
                    c.nom,
                    c.societe,
                    c.region,
                    c.departement,
                    c.commune,
                    c.referenceAutorisation,
                  ].map((valeur, i) => (
                    <td key={i} style={{ padding: "11px" }}>
                      {valeur || "Non renseigné"}
                    </td>
                  ))}
                </tr>
              ))}

              {carrieresFiltrees.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ padding: "18px", textAlign: "center" }}>
                    Aucune carrière ne correspond à votre recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export default Rapports;
