import { useEffect, useMemo, useState } from "react";

const lire = (cle) => {
  try {
    return JSON.parse(localStorage.getItem(cle) || "[]");
  } catch {
    return [];
  }
};

const normaliser = (valeur) =>
  String(valeur || "").trim().toLocaleLowerCase("fr");

const bouton = {
  border: "none",
  borderRadius: "7px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 600,
  fontSize: "13px",
};

const champ = {
  width: "100%",
  padding: "11px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: "7px",
  marginTop: "6px",
  boxSizing: "border-box",
  background: "#ffffff",
  color: "#1e293b",
  fontSize: "14px",
};

function lireNomPointeur(pointeur) {
  return typeof pointeur === "string"
    ? pointeur
    : pointeur?.nom || "";
}

function Mouvements() {
  const [secteurs, setSecteurs] = useState(() =>
    lire("organisationPointeurs")
  );
  const [carrieres, setCarrieres] = useState(() => lire("carrieres"));
  const [mouvements, setMouvements] = useState(() =>
    lire("mouvementsPointeurs")
  );

  const [recherche, setRecherche] = useState("");
  const [pointeurSelectionne, setPointeurSelectionne] = useState("");
  const [zoneDestination, setZoneDestination] = useState("");
  const [motif, setMotif] = useState("Réorganisation");
  const [precisionMotif, setPrecisionMotif] = useState("");

  const [nombreTirage, setNombreTirage] = useState("1");
  const [tirageEnCours, setTirageEnCours] = useState(false);
  const [resultatTirage, setResultatTirage] = useState([]);
  const [messageTirage, setMessageTirage] = useState("");

  const [onglet, setOnglet] = useState("nouveau");

  useEffect(() => {
    const actualiser = () => {
      setSecteurs(lire("organisationPointeurs"));
      setCarrieres(lire("carrieres"));
      setMouvements(lire("mouvementsPointeurs"));
    };

    window.addEventListener("storage", actualiser);
    window.addEventListener("focus", actualiser);
    window.addEventListener("pointeurs-updated", actualiser);
    window.addEventListener("carrieres-updated", actualiser);
    window.addEventListener("mouvements-updated", actualiser);

    return () => {
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("focus", actualiser);
      window.removeEventListener("pointeurs-updated", actualiser);
      window.removeEventListener("carrieres-updated", actualiser);
      window.removeEventListener("mouvements-updated", actualiser);
    };
  }, []);

  const zones = useMemo(() => {
    return secteurs.map((secteur) => ({
      ...secteur,
      pointeurs: secteur.pointeurs || [],
    }));
  }, [secteurs]);

  // Une même personne peut être présente dans plusieurs secteurs.
  const listePointeurs = useMemo(() => {
    const resultat = new Map();

    secteurs.forEach((secteur) => {
      (secteur.pointeurs || []).forEach((pointeur) => {
        const nom = lireNomPointeur(pointeur);
        const cle = normaliser(nom);

        if (!cle) return;

        if (!resultat.has(cle)) {
          resultat.set(cle, {
            nom,
            secteurs: [],
          });
        }

        const personne = resultat.get(cle);

        const dejaPresent = personne.secteurs.some(
          (s) => String(s.id) === String(secteur.id)
        );

        if (!dejaPresent) {
          personne.secteurs.push({
            ...secteur,
            donneesPointeur:
              typeof pointeur === "object" ? pointeur : null,
          });
        }
      });
    });

    return Array.from(resultat.values()).sort((a, b) =>
      a.nom.localeCompare(b.nom, "fr")
    );
  }, [secteurs]);

  const pointeursFiltres = useMemo(() => {
    return listePointeurs.filter((p) =>
      normaliser(p.nom).includes(normaliser(recherche))
    );
  }, [listePointeurs, recherche]);

  const personneActive = listePointeurs.find(
    (p) => normaliser(p.nom) === normaliser(pointeurSelectionne)
  );

  const trouverCarrieresZone = (zone) => {
    if (!zone) return [];

    return carrieres.filter((carriere) => {
      const communeCorrespond =
        (zone.communes || []).some(
          (commune) =>
            normaliser(commune) === normaliser(carriere.commune)
        );

      const regionCorrespond =
        !carriere.region ||
        normaliser(carriere.region) === normaliser(zone.region);

      const departementCorrespond =
        !carriere.departement ||
        normaliser(carriere.departement) ===
          normaliser(zone.departement);

      return (
        communeCorrespond &&
        regionCorrespond &&
        departementCorrespond
      );
    });
  };

  const trouverPointeursZone = (zone) => {
    if (!zone) return [];

    return (zone.pointeurs || [])
      .map(lireNomPointeur)
      .filter(Boolean);
  };

  const trouverCarrieresPointeur = (affectation) => {
    const donnees = affectation?.donneesPointeur;

    if (!donnees) return [];

    const ids = donnees.carrieresIds || donnees.carrieres || [];

    if (!Array.isArray(ids)) return [];

    return carrieres.filter((carriere) =>
      ids.some((id) => String(id) === String(carriere.id))
    );
  };

  const enregistrerMouvements = (nouvelleListe) => {
    try {
      localStorage.setItem(
        "mouvementsPointeurs",
        JSON.stringify(nouvelleListe)
      );
      setMouvements(nouvelleListe);
      window.dispatchEvent(new Event("mouvements-updated"));
    } catch (error) {
      alert("Erreur d'enregistrement : " + error.message);
    }
  };

  const choisirPointeur = (nom) => {
    setPointeurSelectionne(nom);
    setResultatTirage([]);
    setMessageTirage("");
    setZoneDestination("");
  };

  const lancerTirage = () => {
    if (pointeursFiltres.length === 0) {
      alert("Aucun pointeur ne correspond à cette recherche.");
      return;
    }

    const nombre = Math.max(
      1,
      Math.min(Number(nombreTirage) || 1, pointeursFiltres.length)
    );

    setTirageEnCours(true);
    setResultatTirage([]);
    setMessageTirage("Les noms sont en train de tourner...");

    window.setTimeout(() => {
      const candidats = [...pointeursFiltres];
      const selection = [];

      for (let i = 0; i < nombre; i++) {
        const index = Math.floor(Math.random() * candidats.length);
        selection.push(candidats[index]);
        candidats.splice(index, 1);
      }

      setResultatTirage(selection);
      setPointeurSelectionne(selection[0]?.nom || "");
      setZoneDestination("");
      setTirageEnCours(false);
      setMessageTirage(
        selection.length === 1
          ? "Le tirage a désigné ce pointeur."
          : `${selection.length} pointeurs ont été tirés au sort.`
      );
    }, 1800);
  };

  const proposerZones = (personne) => {
    if (!personne) return [];

    const zonesActuelles = personne.secteurs.map((s) => String(s.id));

    return zones
      .filter((zone) => !zonesActuelles.includes(String(zone.id)))
      .map((zone) => {
        const nombreCarrieres = trouverCarrieresZone(zone).length;
        const nombrePointeursZone = trouverPointeursZone(zone).length;

        return {
          ...zone,
          nombreCarrieres,
          nombrePointeursZone,
        };
      })
      .sort(
        (a, b) =>
          a.nombrePointeursZone - b.nombrePointeursZone ||
          a.nombreCarrieres - b.nombreCarrieres
      );
  };

  const suggestions = useMemo(
    () => proposerZones(personneActive),
    [personneActive, zones, carrieres]
  );

  const creerDemande = () => {
    if (!personneActive) {
      alert("Veuillez sélectionner un pointeur.");
      return;
    }

    if (!zoneDestination) {
      alert("Veuillez choisir une nouvelle zone.");
      return;
    }

    const destination = zones.find(
      (zone) => String(zone.id) === String(zoneDestination)
    );

    if (!destination) {
      alert("La zone choisie est introuvable.");
      return;
    }

    const estDejaAffecte = personneActive.secteurs.some(
      (s) => String(s.id) === String(destination.id)
    );

    if (estDejaAffecte) {
      alert("Ce pointeur est déjà affecté à cette zone.");
      return;
    }

    const dejaEnAttente = mouvements.some(
      (m) =>
        normaliser(m.pointeur) === normaliser(personneActive.nom) &&
        String(m.zoneDestinationId) === String(destination.id) &&
        m.statut === "En attente"
    );

    if (dejaEnAttente) {
      alert("Une demande identique est déjà en attente.");
      return;
    }

    const ancienneAffectation = personneActive.secteurs
      .map((s) => ({
        id: s.id,
        communes: s.communes || [],
        region: s.region,
        departement: s.departement,
      }));

    const demande = {
      id: Date.now(),
      pointeur: personneActive.nom,
      anciennesAffectations: ancienneAffectation,
      zoneDestinationId: destination.id,
      zoneDestination: (destination.communes || []).join(", "),
      regionDestination: destination.region || "",
      departementDestination: destination.departement || "",
      motif,
      precisionMotif,
      dateDemande: new Date().toISOString(),
      statut: "En attente",
      dateDecision: null,
    };

    enregistrerMouvements([demande, ...mouvements]);

    setOnglet("attente");
    setPrecisionMotif("");
    alert("La demande de mouvement a été enregistrée.");
  };

  const prendreDecision = (id, decision) => {
    const confirmation = window.confirm(
      decision === "Accepté"
        ? "Confirmer l'acceptation de ce mouvement ?"
        : "Confirmer le refus de ce mouvement ?"
    );

    if (!confirmation) return;

    const nouvelleListe = mouvements.map((mouvement) =>
      mouvement.id === id
        ? {
            ...mouvement,
            statut: decision,
            dateDecision: new Date().toISOString(),
            decidePar: "Directeur",
          }
        : mouvement
    );

    enregistrerMouvements(nouvelleListe);

    if (decision === "Accepté") {
      alert(
        "Mouvement accepté. La décision est enregistrée dans l'historique. Pensez à mettre à jour l'affectation dans le module Pointeurs."
      );
    } else {
      alert("Mouvement refusé. La décision est enregistrée.");
    }
  };

  const afficherAnciennesZones = (mouvement) => {
    if (!mouvement.anciennesAffectations?.length) {
      return "Non renseignée";
    }

    return mouvement.anciennesAffectations
      .map((zone) => (zone.communes || []).join(", "))
      .join(" / ");
  };

  const demandesEnAttente = mouvements.filter(
    (m) => m.statut === "En attente"
  );

  const historique = mouvements.filter(
    (m) => m.statut !== "En attente"
  );

  const dateFr = (date) =>
    date
      ? new Date(date).toLocaleDateString("fr-FR")
      : "Non renseignée";

  return (
    <section className="dashboard">
      <style>{`
        @keyframes mouvementTourner {
          0% { transform: rotate(-3deg) scale(0.98); }
          25% { transform: rotate(3deg) scale(1.02); }
          50% { transform: rotate(-3deg) scale(1.02); }
          75% { transform: rotate(3deg) scale(1.02); }
          100% { transform: rotate(0deg) scale(1); }
        }
        .mouvement-animation {
          animation: mouvementTourner 0.35s ease-in-out infinite;
        }
      `}</style>

      <div className="section-heading">
        <div>
          <h2>Gestion des mouvements</h2>
          <p>Propositions, affectations et suivi des décisions.</p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div className="stat-card">
          <div className="stat-icon orange">♙</div>
          <span>Pointeurs enregistrés</span>
          <strong>{listePointeurs.length}</strong>
          <small>Personnes distinctes</small>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">⇄</div>
          <span>Demandes en attente</span>
          <strong>{demandesEnAttente.length}</strong>
          <small>À examiner</small>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">✓</div>
          <span>Mouvements acceptés</span>
          <strong>
            {mouvements.filter((m) => m.statut === "Accepté").length}
          </strong>
          <small>Décisions enregistrées</small>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "18px",
        }}
      >
        {[
          ["nouveau", "Nouveau mouvement"],
          ["attente", `Demandes en attente (${demandesEnAttente.length})`],
          ["historique", "Historique"],
        ].map(([valeur, libelle]) => (
          <button
            key={valeur}
            type="button"
            onClick={() => setOnglet(valeur)}
            style={{
              ...bouton,
              background: onglet === valeur ? "#16834A" : "#e2e8f0",
              color: onglet === valeur ? "#ffffff" : "#334155",
            }}
          >
            {libelle}
          </button>
        ))}
      </div>

      {onglet === "nouveau" && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "18px",
              alignItems: "start",
            }}
          >
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "20px",
              }}
            >
              <h3 style={{ marginTop: 0 }}>Choisir un pointeur</h3>

              <label style={{ fontWeight: 600, fontSize: "13px" }}>
                Rechercher par nom
                <input
                  style={champ}
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder="Taper le nom d'un pointeur..."
                />
              </label>

              <label
                style={{
                  display: "block",
                  marginTop: "15px",
                  fontWeight: 600,
                  fontSize: "13px",
                }}
              >
                Liste des pointeurs
                <select
                  style={champ}
                  value={pointeurSelectionne}
                  onChange={(e) => choisirPointeur(e.target.value)}
                >
                  <option value="">Sélectionner un pointeur</option>
                  {pointeursFiltres.map((p) => (
                    <option key={normaliser(p.nom)} value={p.nom}>
                      {p.nom}
                    </option>
                  ))}
                </select>
              </label>

              <div
                style={{
                  marginTop: "20px",
                  padding: "15px",
                  borderRadius: "9px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <h4 style={{ marginTop: 0 }}>Tirage au sort</h4>
                <p style={{ color: "#64748b", fontSize: "13px" }}>
                  Faites tourner les noms pour obtenir une ou plusieurs
                  propositions de pointeurs.
                </p>

                <label style={{ fontSize: "13px", fontWeight: 600 }}>
                  Nombre de pointeurs à tirer
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, pointeursFiltres.length)}
                    value={nombreTirage}
                    onChange={(e) => setNombreTirage(e.target.value)}
                    style={champ}
                  />
                </label>

                <div
                  className={tirageEnCours ? "mouvement-animation" : ""}
                  style={{
                    margin: "16px 0",
                    minHeight: "95px",
                    display: "grid",
                    placeItems: "center",
                    textAlign: "center",
                    borderRadius: "12px",
                    border: "2px dashed #86c7a5",
                    background: "#ecfdf5",
                    padding: "12px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "28px" }}>
                      {tirageEnCours ? "🎲" : "🎯"}
                    </div>
                    <strong style={{ color: "#166534" }}>
                      {tirageEnCours
                        ? "Tirage en cours..."
                        : resultatTirage.length
                          ? resultatTirage.map((p) => p.nom).join(" • ")
                          : "Le bocal des pointeurs"}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={tirageEnCours || pointeursFiltres.length === 0}
                  onClick={lancerTirage}
                  style={{
                    ...bouton,
                    width: "100%",
                    background: "#16834A",
                    color: "#ffffff",
                    opacity:
                      tirageEnCours || pointeursFiltres.length === 0
                        ? 0.5
                        : 1,
                  }}
                >
                  {tirageEnCours ? "Tirage en cours..." : "Faire tourner le tirage"}
                </button>

                {messageTirage && (
                  <p
                    style={{
                      fontSize: "12px",
                      color: "#166534",
                      marginBottom: 0,
                    }}
                  >
                    {messageTirage}
                  </p>
                )}
              </div>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "20px",
              }}
            >
              <h3 style={{ marginTop: 0 }}>Informations du pointeur</h3>

              {!personneActive ? (
                <p style={{ color: "#64748b" }}>
                  Sélectionnez un pointeur ou faites un tirage au sort pour
                  afficher ses informations.
                </p>
              ) : (
                <>
                  <h2 style={{ color: "#16834A", marginBottom: "15px" }}>
                    {personneActive.nom}
                  </h2>

                  {personneActive.secteurs.map((affectation) => {
                    const listeCarrieres =
                      trouverCarrieresPointeur(affectation);

                    return (
                      <div
                        key={affectation.id}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "9px",
                          padding: "13px",
                          marginBottom: "12px",
                        }}
                      >
                        <strong>
                          Affectation actuelle :{" "}
                          {(affectation.communes || []).join(", ")}
                        </strong>
                        <p>
                          <strong>Région :</strong>{" "}
                          {affectation.region || "Non renseignée"}
                        </p>
                        <p>
                          <strong>Département :</strong>{" "}
                          {affectation.departement || "Non renseigné"}
                        </p>
                        <p>
                          <strong>Chef de secteur :</strong>{" "}
                          {affectation.chefSecteur || "Non renseigné"}
                        </p>
                        <p>
                          <strong>Carrières attribuées au pointeur :</strong>{" "}
                          {listeCarrieres.length}
                        </p>

                        {listeCarrieres.length > 0 ? (
                          <ul style={{ paddingLeft: "20px" }}>
                            {listeCarrieres.map((c) => (
                              <li key={c.id}>{c.nom}</li>
                            ))}
                          </ul>
                        ) : (
                          <small style={{ color: "#64748b" }}>
                            Aucune carrière individuelle renseignée pour
                            cette affectation.
                          </small>
                        )}
                      </div>
                    );
                  })}

                  <div
                    style={{
                      padding: "12px",
                      background: "#eff6ff",
                      borderRadius: "8px",
                      fontSize: "13px",
                    }}
                  >
                    <strong>
                      {personneActive.secteurs.length} affectation(s)
                      actuelle(s)
                    </strong>
                  </div>
                </>
              )}
            </div>
          </div>

          {personneActive && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "20px",
                marginTop: "18px",
              }}
            >
              <h3 style={{ marginTop: 0 }}>Nouvelle zone d'affectation</h3>

              <label style={{ fontWeight: 600, fontSize: "13px" }}>
                Choisir une zone
                <select
                  style={champ}
                  value={zoneDestination}
                  onChange={(e) => setZoneDestination(e.target.value)}
                >
                  <option value="">Sélectionner une nouvelle zone</option>
                  {zones
                    .filter(
                      (zone) =>
                        !personneActive.secteurs.some(
                          (s) => String(s.id) === String(zone.id)
                        )
                    )
                    .map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {(zone.communes || []).join(", ")} —{" "}
                        {zone.departement || ""}
                      </option>
                    ))}
                </select>
              </label>

              {zoneDestination &&
                (() => {
                  const zone = zones.find(
                    (z) => String(z.id) === String(zoneDestination)
                  );

                  if (!zone) return null;

                  const carrieresZone = trouverCarrieresZone(zone);
                  const pointeursZone = trouverPointeursZone(zone);

                  return (
                    <div
                      style={{
                        marginTop: "16px",
                        padding: "17px",
                        background: "#f8fafc",
                        border: "1px solid #dbeafe",
                        borderRadius: "10px",
                      }}
                    >
                      <h3 style={{ color: "#16834A", marginTop: 0 }}>
                        {(zone.communes || []).join(", ")}
                      </h3>
                      <p>
                        <strong>Région :</strong> {zone.region}
                      </p>
                      <p>
                        <strong>Département :</strong> {zone.departement}
                      </p>
                      <p>
                        <strong>Chef de secteur :</strong>{" "}
                        {zone.chefSecteur || "Non renseigné"}
                      </p>
                      <p>
                        <strong>Nombre de carrières dans la zone :</strong>{" "}
                        {carrieresZone.length}
                      </p>
                      <p>
                        <strong>Pointeurs déjà affectés :</strong>{" "}
                        {pointeursZone.length}
                      </p>

                      <h4>Carrières de la zone</h4>
                      {carrieresZone.length ? (
                        <ul>
                          {carrieresZone.map((c) => (
                            <li key={c.id}>
                              {c.nom || "Carrière sans nom"}
                              {c.commune ? ` — ${c.commune}` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p style={{ color: "#64748b" }}>
                          Aucune carrière enregistrée dans les communes
                          de cette zone.
                        </p>
                      )}

                      <h4>Pointeurs déjà présents</h4>
                      {pointeursZone.length ? (
                        <p>{pointeursZone.join(", ")}</p>
                      ) : (
                        <p style={{ color: "#64748b" }}>
                          Aucun pointeur enregistré.
                        </p>
                      )}
                    </div>
                  );
                })()}

              <h3 style={{ marginTop: "22px" }}>
                Suggestions de zones
              </h3>
              <p style={{ color: "#64748b", fontSize: "13px" }}>
                Les zones sont proposées en priorité selon leur nombre de
                pointeurs, puis leur nombre de carrières. Ces suggestions
                restent indicatives.
              </p>

              {suggestions.length === 0 ? (
                <p style={{ color: "#64748b" }}>
                  Aucune autre zone disponible pour ce pointeur.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: "10px",
                  }}
                >
                  {suggestions.slice(0, 5).map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setZoneDestination(String(zone.id))}
                      style={{
                        textAlign: "left",
                        padding: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "8px",
                        background:
                          String(zoneDestination) === String(zone.id)
                            ? "#ecfdf5"
                            : "#ffffff",
                        cursor: "pointer",
                        color: "#1e293b",
                      }}
                    >
                      <strong style={{ color: "#16834A" }}>
                        {(zone.communes || []).join(", ")}
                      </strong>
                      <small style={{ display: "block", marginTop: "7px" }}>
                        {zone.nombrePointeursZone} pointeur(s) déjà présent(s)
                      </small>
                      <small style={{ display: "block" }}>
                        {zone.nombreCarrieres} carrière(s)
                      </small>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ marginTop: "22px" }}>
                <label style={{ fontWeight: 600, fontSize: "13px" }}>
                  Motif du mouvement
                  <select
                    style={champ}
                    value={motif}
                    onChange={(e) => setMotif(e.target.value)}
                  >
                    <option>Réorganisation</option>
                    <option>Renfort</option>
                    <option>Remplacement</option>
                    <option>Rééquilibrage des affectations</option>
                    <option>Autre</option>
                  </select>
                </label>

                <label
                  style={{
                    display: "block",
                    marginTop: "14px",
                    fontWeight: 600,
                    fontSize: "13px",
                  }}
                >
                  Précisions (facultatif)
                  <textarea
                    style={{ ...champ, minHeight: "80px", resize: "vertical" }}
                    value={precisionMotif}
                    onChange={(e) => setPrecisionMotif(e.target.value)}
                    placeholder="Ajouter une précision..."
                  />
                </label>

                <button
                  type="button"
                  onClick={creerDemande}
                  disabled={!zoneDestination}
                  style={{
                    ...bouton,
                    marginTop: "16px",
                    background: "#16834A",
                    color: "#ffffff",
                    opacity: zoneDestination ? 1 : 0.5,
                  }}
                >
                  Soumettre la demande de mouvement
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {onglet === "attente" && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <h3 style={{ marginTop: 0 }}>Demandes en attente</h3>

          {demandesEnAttente.length === 0 ? (
            <p style={{ color: "#64748b" }}>
              Aucune demande en attente.
            </p>
          ) : (
            demandesEnAttente.map((mouvement) => (
              <div
                key={mouvement.id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "9px",
                  padding: "16px",
                  marginTop: "12px",
                }}
              >
                <h3 style={{ color: "#16834A", marginTop: 0 }}>
                  {mouvement.pointeur}
                </h3>
                <p>
                  <strong>Ancienne(s) zone(s) :</strong>{" "}
                  {afficherAnciennesZones(mouvement)}
                </p>
                <p>
                  <strong>Nouvelle zone :</strong>{" "}
                  {mouvement.zoneDestination}
                </p>
                <p>
                  <strong>Région :</strong>{" "}
                  {mouvement.regionDestination}
                </p>
                <p>
                  <strong>Département :</strong>{" "}
                  {mouvement.departementDestination}
                </p>
                <p>
                  <strong>Motif :</strong> {mouvement.motif}
                </p>
                {mouvement.precisionMotif && (
                  <p>
                    <strong>Précisions :</strong>{" "}
                    {mouvement.precisionMotif}
                  </p>
                )}
                <p>
                  <strong>Date de demande :</strong>{" "}
                  {dateFr(mouvement.dateDemande)}
                </p>

                <span
                  style={{
                    display: "inline-block",
                    padding: "5px 9px",
                    borderRadius: "20px",
                    background: "#fef3c7",
                    color: "#92400e",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                >
                  En attente
                </span>

                <div
                  style={{
                    display: "flex",
                    gap: "9px",
                    flexWrap: "wrap",
                    marginTop: "16px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => prendreDecision(mouvement.id, "Accepté")}
                    style={{
                      ...bouton,
                      background: "#16834A",
                      color: "#ffffff",
                    }}
                  >
                    Accepter
                  </button>
                  <button
                    type="button"
                    onClick={() => prendreDecision(mouvement.id, "Refusé")}
                    style={{
                      ...bouton,
                      background: "#fee2e2",
                      color: "#b91c1c",
                    }}
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {onglet === "historique" && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <h3 style={{ marginTop: 0 }}>Historique des mouvements</h3>

          {historique.length === 0 ? (
            <p style={{ color: "#64748b" }}>
              Aucun mouvement décidé pour le moment.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {historique.map((mouvement) => (
                <div
                  key={mouvement.id}
                  style={{
                    border: "1px solid #e2e8f0",
                    borderRadius: "9px",
                    padding: "15px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{mouvement.pointeur}</strong>
                    <span
                      style={{
                        color:
                          mouvement.statut === "Accepté"
                            ? "#16834A"
                            : "#b91c1c",
                        fontWeight: 700,
                      }}
                    >
                      {mouvement.statut}
                    </span>
                  </div>
                  <p>
                    <strong>Ancienne zone :</strong>{" "}
                    {afficherAnciennesZones(mouvement)}
                  </p>
                  <p>
                    <strong>Nouvelle zone :</strong>{" "}
                    {mouvement.zoneDestination}
                  </p>
                  <p>
                    <strong>Motif :</strong> {mouvement.motif}
                  </p>
                  <small style={{ color: "#64748b" }}>
                    Demande : {dateFr(mouvement.dateDemande)} — Décision :{" "}
                    {dateFr(mouvement.dateDecision)}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default Mouvements;