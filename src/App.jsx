
import { useEffect, useMemo, useState } from "react";
import Carte from "./Carte";
import Carriere from "./Carriere";
import ModulePointeurs from "./Pointeurs";
import Mouvements from "./Mouvements";
import "./App.css";
import Rapports from "./Rapports";

const menus = [
  { nom: "Tableau de bord", icone: "▦" },
  { nom: "Carte", icone: "⌖" },
  { nom: "Sociétés", icone: "▤" },
  { nom: "Carrières", icone: "◈" },
  { nom: "Pointeurs", icone: "♙" },
  { nom: "Mouvements", icone: "⇄" },
  { nom: "Rapports", icone: "▥" },
  { nom: "Utilisateurs", icone: "♧" },
];

const lireCarrieres = () => {
  try {
    return JSON.parse(localStorage.getItem("carrieres") || "[]");
  } catch {
    return [];
  }
};

const lireSecteurs = () => {
  try {
    return JSON.parse(localStorage.getItem("organisationPointeurs") || "[]");
  } catch {
    return [];
  }
};

const normaliserNom = (nom) =>
  String(nom || "").trim().toLocaleLowerCase("fr");

const enregistrerCarrieres = (liste) => {
  localStorage.setItem("carrieres", JSON.stringify(liste));
  window.dispatchEvent(new Event("carrieres-updated"));
};

const champStyle = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: "7px",
  marginTop: "6px",
  boxSizing: "border-box",
  fontSize: "14px",
  background: "#ffffff",
  color: "#1e293b",
  outline: "none",
};

const boutonStyle = {
  border: "none",
  borderRadius: "7px",
  padding: "9px 13px",
  cursor: "pointer",
  fontWeight: 600,
};

// --------------------------------------------------
// APPLICATION PRINCIPALE
// --------------------------------------------------

function App() {
  const [page, setPage] = useState("Tableau de bord");
  const [carrieres, setCarrieres] = useState(lireCarrieres);
  const [societeSelectionnee, setSocieteSelectionnee] = useState(null);
  const [nombrePointeurs, setNombrePointeurs] = useState(0);

  const [carriereEnEdition, setCarriereEnEdition] = useState(null);
  const [formEdition, setFormEdition] = useState({});
  const [documentEnCours, setDocumentEnCours] = useState(false);

  // Permet au module Pointeurs d'ouvrir automatiquement la carte.
  useEffect(() => {
    const ouvrirCarte = () => {
      setPage("Carte");
    };

    window.addEventListener("changer-page-carte", ouvrirCarte);

    return () => {
      window.removeEventListener("changer-page-carte", ouvrirCarte);
    };
  }, []);

  // Actualisation des carrières et des pointeurs.
  useEffect(() => {
    const actualiser = () => {
      setCarrieres(lireCarrieres());

      const secteurs = lireSecteurs();
      const noms = new Set();

      secteurs.forEach((secteur) => {
        (secteur.pointeurs || []).forEach((pointeur) => {
          const nom =
            typeof pointeur === "string" ? pointeur : pointeur?.nom;

          if (nom) noms.add(normaliserNom(nom));
        });
      });

      setNombrePointeurs(noms.size);
    };

    actualiser();

    window.addEventListener("carrieres-updated", actualiser);
    window.addEventListener("pointeurs-updated", actualiser);
    window.addEventListener("storage", actualiser);
    window.addEventListener("focus", actualiser);

    return () => {
      window.removeEventListener("carrieres-updated", actualiser);
      window.removeEventListener("pointeurs-updated", actualiser);
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("focus", actualiser);
    };
  }, []);

  // Regroupement des carrières par société.
  const societes = useMemo(() => {
    const groupes = new Map();

    carrieres.forEach((carriere) => {
      const nom = String(carriere.societe || "").trim();
      if (!nom) return;

      const cle = normaliserNom(nom);

      if (!groupes.has(cle)) {
        groupes.set(cle, { nom, carrieres: [] });
      }

      groupes.get(cle).carrieres.push(carriere);
    });

    return Array.from(groupes.values()).sort((a, b) =>
      a.nom.localeCompare(b.nom, "fr")
    );
  }, [carrieres]);

  const societeActive = societes.find(
    (societe) =>
      normaliserNom(societe.nom) === normaliserNom(societeSelectionnee)
  );

  // --------------------------------------------------
  // MODIFICATION D'UNE CARRIÈRE
  // --------------------------------------------------

  const ouvrirEdition = (carriere) => {
    setCarriereEnEdition(carriere.id);

    setFormEdition({
      nom: carriere.nom || "",
      societe: carriere.societe || "",
      responsable: carriere.responsable || "",
      telephone: carriere.telephone || "",
      adresse: carriere.adresse || "",
      referenceAutorisation: carriere.referenceAutorisation || "",
      dateDelivrance: carriere.dateDelivrance || "",
      dateExpiration: carriere.dateExpiration || "",
      substance: carriere.substance || "",
      region: carriere.region || "",
      departement: carriere.departement || "",
      commune: carriere.commune || "",
      superficie: carriere.superficie || "",
    });
  };

  const modifierEdition = (e) => {
    const { name, value } = e.target;
    setFormEdition((ancien) => ({ ...ancien, [name]: value }));
  };

  const sauvegarderEdition = (e) => {
    e.preventDefault();

    if (
      formEdition.dateDelivrance &&
      formEdition.dateExpiration &&
      formEdition.dateExpiration < formEdition.dateDelivrance
    ) {
      alert(
        "La date d'expiration ne peut pas être antérieure à la date de délivrance."
      );
      return;
    }

    const ancienneCarriere = carrieres.find(
      (c) => c.id === carriereEnEdition
    );

    if (!ancienneCarriere) return;

    const ancienneSociete = normaliserNom(ancienneCarriere.societe);
    const nouvelleSociete = String(formEdition.societe || "").trim();

    if (!nouvelleSociete) {
      alert("Le nom de la société est obligatoire.");
      return;
    }

    const nouvellesDonnees = carrieres.map((carriere) =>
      carriere.id === carriereEnEdition
        ? { ...carriere, ...formEdition, societe: nouvelleSociete }
        : carriere
    );

    const donneesFinales = nouvellesDonnees.map((carriere) => {
      if (
        normaliserNom(nouvelleSociete) === ancienneSociete ||
        normaliserNom(carriere.societe) === normaliserNom(nouvelleSociete)
      ) {
        if (carriere.id === carriereEnEdition) {
          return {
            ...carriere,
            responsable: formEdition.responsable,
            telephone: formEdition.telephone,
            adresse: formEdition.adresse,
          };
        }
      }

      return carriere;
    });

    try {
      enregistrerCarrieres(donneesFinales);
      setCarriereEnEdition(null);
      alert("Les modifications ont été enregistrées.");
    } catch (error) {
      alert("Erreur lors de l'enregistrement : " + error.message);
    }
  };

  // --------------------------------------------------
  // SUPPRESSION D'UNE CARRIÈRE OU D'UNE SOCIÉTÉ
  // --------------------------------------------------

  const supprimerCarriere = (carriere) => {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer la carrière « ${carriere.nom} » ? Cette opération est définitive.`
    );

    if (!confirmation) return;

    try {
      enregistrerCarrieres(
        carrieres.filter((c) => c.id !== carriere.id)
      );

      setCarriereEnEdition(null);
      alert("La carrière a été supprimée.");
    } catch (error) {
      alert("Impossible de supprimer la carrière : " + error.message);
    }
  };

  const supprimerSociete = () => {
    if (!societeActive) return;

    const confirmation = window.confirm(
      `Attention : voulez-vous vraiment supprimer la société « ${societeActive.nom} » et ses ${societeActive.carrieres.length} carrière(s) ? Cette opération est définitive.`
    );

    if (!confirmation) return;

    try {
      const nouvellesCarrieres = carrieres.filter(
        (c) =>
          normaliserNom(c.societe) !== normaliserNom(societeActive.nom)
      );

      enregistrerCarrieres(nouvellesCarrieres);
      setSocieteSelectionnee(null);
      setCarriereEnEdition(null);

      alert("La société et ses carrières ont été supprimées.");
    } catch (error) {
      alert("Impossible de supprimer la société : " + error.message);
    }
  };

  // --------------------------------------------------
  // GESTION DES DOCUMENTS
  // --------------------------------------------------

  const ajouterDocument = async (carriereId, e) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;

    if (fichier.size > 5 * 1024 * 1024) {
      alert("Le document dépasse 5 Mo. Veuillez choisir un fichier plus léger.");
      e.target.value = "";
      return;
    }

    setDocumentEnCours(true);

    try {
      const contenu = await new Promise((resolve, reject) => {
        const lecteur = new FileReader();

        lecteur.onload = () => resolve(lecteur.result);
        lecteur.onerror = () =>
          reject(new Error("Impossible de lire ce document."));

        lecteur.readAsDataURL(fichier);
      });

      const nouvellesCarrieres = carrieres.map((carriere) => {
        if (carriere.id !== carriereId) return carriere;

        const documents = Array.isArray(carriere.documents)
          ? carriere.documents
          : [];

        return {
          ...carriere,
          documents: [
            ...documents,
            {
              id: Date.now(),
              nom: fichier.name,
              type: fichier.type || "application/octet-stream",
              contenu,
              dateAjout: new Date().toISOString(),
            },
          ],
        };
      });

      enregistrerCarrieres(nouvellesCarrieres);
      alert("Le document a été ajouté.");
    } catch (error) {
      alert(
        "Impossible d'ajouter le document. Le stockage du navigateur est peut-être plein. " +
          error.message
      );
    } finally {
      setDocumentEnCours(false);
      e.target.value = "";
    }
  };

  const supprimerDocument = (carriereId, documentId) => {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer ce document ?"
    );

    if (!confirmation) return;

    const nouvellesCarrieres = carrieres.map((carriere) => {
      if (carriere.id !== carriereId) return carriere;

      return {
        ...carriere,
        documents: (carriere.documents || []).filter(
          (doc) => doc.id !== documentId
        ),
      };
    });

    try {
      enregistrerCarrieres(nouvellesCarrieres);
    } catch (error) {
      alert("Erreur : " + error.message);
    }
  };

  // --------------------------------------------------
  // AFFICHAGE
  // --------------------------------------------------

  return (
    <div className="application">
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">GC</div>
          <div>
            <h2>GESTION</h2>
            <span>DE CARRIÈRES</span>
          </div>
        </div>

        <div className="region-label">ESPACE RÉGIONAL</div>

        <div className="region-name">
          <span>📍</span> Région de Thiès
        </div>

        <div className="menu-label">MENU PRINCIPAL</div>

        <nav>
          {menus.map((menu) => (
            <button
              key={menu.nom}
              className={`menu-item ${page === menu.nom ? "active" : ""}`}
              onClick={() => {
                setPage(menu.nom);

                if (menu.nom === "Sociétés") {
                  setSocieteSelectionnee(null);
                  setCarriereEnEdition(null);
                }
              }}
            >
              <span className="menu-icon">{menu.icone}</span>
              {menu.nom}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="online-dot"></div>
          <span>Plateforme opérationnelle</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="breadcrumb">GESTION / {page.toUpperCase()}</div>

            <h1>
              {page === "Sociétés" && societeActive
                ? societeActive.nom
                : page}
            </h1>

            <p>Plateforme régionale de suivi – Thiès</p>
          </div>

          <div className="user-area">
            <button className="notification">♧</button>
            <div className="user-avatar">AD</div>

            <div className="user-info">
              <strong>Administrateur</strong>
              <span>Gestionnaire</span>
            </div>
          </div>
        </header>

        {/* TABLEAU DE BORD */}
        {page === "Tableau de bord" ? (
          <section className="dashboard">
            <div className="welcome">
              <div>
                <span className="welcome-tag">ESPACE DE GESTION</span>
                <h2>Bienvenue sur votre plateforme</h2>
                <p>
                  Retrouvez ici les informations et les activités de suivi
                  des carrières de la région de Thiès.
                </p>
              </div>

              <div className="welcome-symbol">⌖</div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Vue d'ensemble</h2>
                <p>Résumé des données enregistrées</p>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon blue">◈</div>
                <span>Total des carrières</span>
                <strong>{carrieres.length}</strong>
                <small>Carrières enregistrées</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon green">▤</div>
                <span>Sociétés</span>
                <strong>{societes.length}</strong>
                <small>Sociétés enregistrées</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon orange">♙</div>
                <span>Pointeurs</span>
                <strong>{nombrePointeurs}</strong>
                <small>Pointeurs enregistrés</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon purple">⇄</div>
                <span>Mouvements</span>
                <strong>
                  {(() => {
                    try {
                      return JSON.parse(
                        localStorage.getItem("mouvementsPointeurs") || "[]"
                      ).filter((m) => m.statut === "En attente").length;
                    } catch {
                      return 0;
                    }
                  })()}
                </strong>
                <small>Demandes en attente</small>
              </div>
            </div>

            <div className="section-heading map-heading">
              <div>
                <h2>Suivi géographique</h2>
                <p>Localisation des carrières dans la région de Thiès</p>
              </div>

              <button
                className="outline-button"
                onClick={() => setPage("Carte")}
              >
                Ouvrir la carte →
              </button>
            </div>

            <div className="map-placeholder">
              <div className="map-message">
                <div className="map-symbol">⌖</div>
                <h3>Carte interactive du Sénégal</h3>
                <p>
                  Consultez les limites administratives et les périmètres
                  des carrières.
                </p>
                <button onClick={() => setPage("Carte")}>
                  Accéder à la carte
                </button>
              </div>
            </div>

            <div className="footer">
              Gestion de carrières © 2026 – Plateforme régionale de suivi – Thiès
            </div>
          </section>

        ) : page === "Carte" ? (
          <section className="dashboard">
            <div className="section-heading">
              <div>
                <h2>Carte géographique</h2>
                <p>Limites administratives du Sénégal</p>
              </div>
            </div>

            <Carte />
          </section>

        ) : page === "Carrières" ? (
          <Carriere />

        ) : page === "Pointeurs" ? (
          <ModulePointeurs />

       ) : page === "Mouvements" ? (
  <Mouvements />

) : page === "Rapports" ? (
  <Rapports />

        ) : page === "Sociétés" ? (
          <section className="dashboard">
            <div className="section-heading">
              <div>
                <h2>Gestion des sociétés</h2>
                <p>
                  Consultez les entreprises, leurs carrières et leurs
                  autorisations.
                </p>
              </div>
            </div>

            {!societeActive ? (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-icon green">▤</div>
                    <span>Total des sociétés</span>
                    <strong>{societes.length}</strong>
                    <small>Entreprises distinctes</small>
                  </div>

                  <div className="stat-card">
                    <div className="stat-icon blue">◈</div>
                    <span>Carrières rattachées</span>
                    <strong>
                      {
                        carrieres.filter((c) =>
                          String(c.societe || "").trim()
                        ).length
                      }
                    </strong>
                    <small>Carrières avec société renseignée</small>
                  </div>
                </div>

                {societes.length === 0 ? (
                  <div className="empty-page">
                    <div className="empty-icon">▤</div>
                    <h2>Aucune société pour le moment</h2>
                    <p>
                      Enregistrez une carrière en renseignant sa société
                      exploitante. L'entreprise apparaîtra automatiquement ici.
                    </p>
                    <button onClick={() => setPage("Carrières")}>
                      Enregistrer une carrière
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(240px, 1fr))",
                      gap: "16px",
                      marginTop: "20px",
                    }}
                  >
                    {societes.map((societe) => (
                      <button
                        key={normaliserNom(societe.nom)}
                        type="button"
                        onClick={() =>
                          setSocieteSelectionnee(societe.nom)
                        }
                        style={{
                          textAlign: "left",
                          padding: "20px",
                          border: "1px solid #e2e8f0",
                          borderRadius: "12px",
                          background: "#ffffff",
                          cursor: "pointer",
                          color: "#1e293b",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                          }}
                        >
                          <div
                            style={{
                              width: "44px",
                              height: "44px",
                              borderRadius: "10px",
                              background: "#ecfdf5",
                              color: "#16834A",
                              display: "grid",
                              placeItems: "center",
                              fontSize: "22px",
                            }}
                          >
                            ▤
                          </div>

                          <div>
                            <strong>{societe.nom}</strong>
                            <p
                              style={{
                                margin: "5px 0 0",
                                color: "#64748b",
                                fontSize: "13px",
                              }}
                            >
                              {societe.carrieres.length} carrière(s)
                            </p>
                          </div>
                        </div>

                        <p
                          style={{
                            marginTop: "16px",
                            color: "#16834A",
                            fontSize: "13px",
                          }}
                        >
                          Consulter la société →
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "22px",
                  marginTop: "20px",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSocieteSelectionnee(null);
                    setCarriereEnEdition(null);
                  }}
                  style={{
                    ...boutonStyle,
                    background: "#f1f5f9",
                    marginBottom: "18px",
                  }}
                >
                  ← Retour aux sociétés
                </button>

                <h2 style={{ marginTop: 0, color: "#16834A" }}>
                  {societeActive.nom}
                </h2>

                <p style={{ color: "#64748b" }}>
                  {societeActive.carrieres.length} carrière(s) rattachée(s)
                  à cette entreprise.
                </p>

                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "9px",
                    padding: "16px",
                    marginTop: "18px",
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>
                    Informations sur la société
                  </h3>

                  <p>
                    <strong>Responsable :</strong>{" "}
                    {societeActive.carrieres.find((c) => c.responsable)
                      ?.responsable || "Non renseigné"}
                  </p>

                  <p>
                    <strong>Téléphone :</strong>{" "}
                    {societeActive.carrieres.find((c) => c.telephone)
                      ?.telephone || "Non renseigné"}
                  </p>

                  <p>
                    <strong>Adresse / Localité :</strong>{" "}
                    {societeActive.carrieres.find((c) => c.adresse)
                      ?.adresse || "Non renseignée"}
                  </p>

                  <p style={{ fontSize: "12px", color: "#64748b" }}>
                    Ces informations sont communes aux carrières de cette
                    société. Pour les modifier, utilisez le bouton Modifier
                    sur une carrière.
                  </p>
                </div>

                <div style={{ marginTop: "24px" }}>
                  <h3>Carrières et autorisations</h3>

                  {societeActive.carrieres.map((carriere) => (
                    <div
                      key={carriere.id}
                      style={{
                        padding: "18px",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        marginTop: "14px",
                        background: "#ffffff",
                      }}
                    >
                      {carriereEnEdition === carriere.id ? (
                        <form onSubmit={sauvegarderEdition}>
                          <h3
                            style={{
                              marginTop: 0,
                              color: "#16834A",
                            }}
                          >
                            Modifier : {carriere.nom}
                          </h3>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns:
                                "repeat(auto-fit, minmax(220px, 1fr))",
                              gap: "14px",
                            }}
                          >
                            {[
                              ["nom", "Nom de la carrière"],
                              ["societe", "Nom de la société"],
                              ["responsable", "Responsable"],
                              ["telephone", "Téléphone"],
                              ["adresse", "Adresse / Localité"],
                              [
                                "referenceAutorisation",
                                "Référence de l'autorisation",
                              ],
                              ["dateDelivrance", "Date de délivrance"],
                              ["dateExpiration", "Date d'expiration"],
                              ["substance", "Substance exploitée"],
                              ["region", "Région"],
                              ["departement", "Département"],
                              ["commune", "Commune"],
                              ["superficie", "Superficie"],
                            ].map(([nom, titre]) => (
                              <label
                                key={nom}
                                style={{
                                  fontWeight: 600,
                                  fontSize: "13px",
                                }}
                              >
                                {titre}

                                <input
                                  style={champStyle}
                                  name={nom}
                                  type={
                                    nom === "dateDelivrance" ||
                                    nom === "dateExpiration"
                                      ? "date"
                                      : nom === "telephone"
                                        ? "tel"
                                        : "text"
                                  }
                                  value={formEdition[nom] || ""}
                                  onChange={modifierEdition}
                                  required={
                                    nom === "nom" ||
                                    nom === "societe" ||
                                    nom === "referenceAutorisation"
                                  }
                                />
                              </label>
                            ))}
                          </div>

                          <div
                            style={{
                              display: "flex",
                              gap: "10px",
                              flexWrap: "wrap",
                              marginTop: "18px",
                            }}
                          >
                            <button
                              type="submit"
                              style={{
                                ...boutonStyle,
                                background: "#16834A",
                                color: "white",
                              }}
                            >
                              Enregistrer les modifications
                            </button>

                            <button
                              type="button"
                              onClick={() => setCarriereEnEdition(null)}
                              style={{
                                ...boutonStyle,
                                background: "#e2e8f0",
                                color: "#334155",
                              }}
                            >
                              Annuler
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: "12px",
                              flexWrap: "wrap",
                            }}
                          >
                            <h3
                              style={{
                                margin: "0 0 12px",
                                color: "#1e293b",
                              }}
                            >
                              {carriere.nom || "Carrière sans nom"}
                            </h3>

                            <div
                              style={{
                                display: "flex",
                                gap: "8px",
                                flexWrap: "wrap",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => ouvrirEdition(carriere)}
                                style={{
                                  ...boutonStyle,
                                  background: "#e0f2fe",
                                  color: "#075985",
                                }}
                              >
                                ✎ Modifier
                              </button>

                              <button
                                type="button"
                                onClick={() => supprimerCarriere(carriere)}
                                style={{
                                  ...boutonStyle,
                                  background: "#fee2e2",
                                  color: "#b91c1c",
                                }}
                              >
                                Supprimer
                              </button>
                            </div>
                          </div>

                          <p>
                            <strong>Référence de l'autorisation :</strong>{" "}
                            {carriere.referenceAutorisation || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Date de délivrance :</strong>{" "}
                            {carriere.dateDelivrance || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Date d'expiration :</strong>{" "}
                            {carriere.dateExpiration || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Substance :</strong>{" "}
                            {carriere.substance || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Région :</strong>{" "}
                            {carriere.region || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Département :</strong>{" "}
                            {carriere.departement || "Non renseigné"}
                          </p>

                          <p>
                            <strong>Commune :</strong>{" "}
                            {carriere.commune || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Superficie :</strong>{" "}
                            {carriere.superficie || "Non renseignée"}
                          </p>

                          <p>
                            <strong>Fichier du périmètre :</strong>{" "}
                            {carriere.fichierPerimetre || "Aucun"}
                          </p>

                          <p>
                            <strong>Date d'enregistrement :</strong>{" "}
                            {carriere.dateEnregistrement
                              ? new Date(
                                  carriere.dateEnregistrement
                                ).toLocaleDateString("fr-FR")
                              : "Non renseignée"}
                          </p>
                        </>
                      )}

                      <div
                        style={{
                          marginTop: "18px",
                          paddingTop: "15px",
                          borderTop: "1px solid #e2e8f0",
                        }}
                      >
                        <h4 style={{ margin: "0 0 12px" }}>
                          Documents de cette carrière
                        </h4>

                        {(carriere.documents || []).length === 0 ? (
                          <p
                            style={{
                              color: "#64748b",
                              fontSize: "13px",
                            }}
                          >
                            Aucun document ajouté.
                          </p>
                        ) : (
                          <div style={{ display: "grid", gap: "9px" }}>
                            {(carriere.documents || []).map((doc) => (
                              <div
                                key={doc.id}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "10px",
                                  flexWrap: "wrap",
                                  background: "#f8fafc",
                                  padding: "10px",
                                  borderRadius: "7px",
                                }}
                              >
                                <span style={{ fontSize: "13px" }}>
                                  📄 {doc.nom}
                                </span>

                                <div
                                  style={{
                                    display: "flex",
                                    gap: "8px",
                                  }}
                                >
                                  <a
                                    href={doc.contenu}
                                    download={doc.nom}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      ...boutonStyle,
                                      background: "#dbeafe",
                                      color: "#1d4ed8",
                                      textDecoration: "none",
                                      fontSize: "12px",
                                    }}
                                  >
                                    Consulter / Télécharger
                                  </a>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      supprimerDocument(
                                        carriere.id,
                                        doc.id
                                      )
                                    }
                                    style={{
                                      ...boutonStyle,
                                      background: "#fee2e2",
                                      color: "#b91c1c",
                                      fontSize: "12px",
                                    }}
                                  >
                                    Supprimer
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <label
                          style={{
                            display: "inline-block",
                            marginTop: "12px",
                            background: "#ecfdf5",
                            color: "#166534",
                            padding: "10px 13px",
                            borderRadius: "7px",
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: "13px",
                          }}
                        >
                          {documentEnCours
                            ? "Ajout en cours..."
                            : "+ Ajouter un document"}

                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                            disabled={documentEnCours}
                            onChange={(e) =>
                              ajouterDocument(carriere.id, e)
                            }
                            style={{ display: "none" }}
                          />
                        </label>

                        <p
                          style={{
                            fontSize: "11px",
                            color: "#64748b",
                            marginTop: "7px",
                          }}
                        >
                          PDF, images ou documents Word — 5 Mo maximum par fichier.
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    marginTop: "24px",
                    paddingTop: "18px",
                    borderTop: "1px solid #e2e8f0",
                  }}
                >
                  <button
                    type="button"
                    onClick={supprimerSociete}
                    style={{
                      ...boutonStyle,
                      background: "#b91c1c",
                      color: "white",
                    }}
                  >
                    Supprimer cette société et toutes ses carrières
                  </button>
                </div>
              </div>
            )}
          </section>

        ) : (
          <section className="empty-page">
            <div className="empty-icon">◈</div>
            <h2>{page}</h2>
            <p>
              Cet espace sera développé dans les prochaines étapes
              de la construction de la plateforme.
            </p>

            <button onClick={() => setPage("Tableau de bord")}>
              Retour au tableau de bord
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
