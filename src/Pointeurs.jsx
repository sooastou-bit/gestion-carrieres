import { useEffect, useMemo, useState } from "react";

const normaliserNom = (nom) =>
  String(nom || "").trim().toLocaleLowerCase("fr");

const lireListe = (cle) => {
  try {
    const donnees = JSON.parse(localStorage.getItem(cle) || "[]");
    return Array.isArray(donnees) ? donnees : [];
  } catch {
    return [];
  }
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
};

const boutonStyle = {
  border: "none",
  borderRadius: "7px",
  padding: "9px 13px",
  cursor: "pointer",
  fontWeight: 600,
};

export default function ModulePointeurs() {
  const [secteurs, setSecteurs] = useState(() =>
    lireListe("organisationPointeurs")
  );

  const [carrieres, setCarrieres] = useState(() =>
    lireListe("carrieres")
  );

  const [pointeursCoordonnees, setPointeursCoordonnees] = useState(() =>
    lireListe("pointeursCoordonnees")
  );

  const [donneesGeo, setDonneesGeo] = useState([]);
  const [chargementGeo, setChargementGeo] = useState(true);
  const [erreurGeo, setErreurGeo] = useState("");

  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [regionSelectionnee, setRegionSelectionnee] = useState("");
  const [departementSelectionne, setDepartementSelectionne] = useState("");
  const [communesSelectionnees, setCommunesSelectionnees] = useState([]);

  const [chefSecteur, setChefSecteur] = useState("");
  const [nomsPointeurs, setNomsPointeurs] = useState("");
  const [coordonneesFormulaire, setCoordonneesFormulaire] = useState({});
  const [affectationsCarrieres, setAffectationsCarrieres] = useState({});
  const [editionId, setEditionId] = useState(null);

  // Actualiser les données lorsque les carrières ou les pointeurs changent.
  useEffect(() => {
    const actualiser = () => {
      setSecteurs(lireListe("organisationPointeurs"));
      setCarrieres(lireListe("carrieres"));
      setPointeursCoordonnees(lireListe("pointeursCoordonnees"));
    };

    window.addEventListener("storage", actualiser);
    window.addEventListener("focus", actualiser);
    window.addEventListener("pointeurs-updated", actualiser);
    window.addEventListener("carrieres-updated", actualiser);

    return () => {
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("focus", actualiser);
      window.removeEventListener("pointeurs-updated", actualiser);
      window.removeEventListener("carrieres-updated", actualiser);
    };
  }, []);

  // Charger les régions, départements et communes du Sénégal.
  useEffect(() => {
    let actif = true;

    const chargerDonnees = async () => {
      try {
        const reponse = await fetch("/donnees/senegal.geojson");

        if (!reponse.ok) {
          throw new Error("Le fichier senegal.geojson est introuvable.");
        }

        const geojson = await reponse.json();

        if (!Array.isArray(geojson.features)) {
          throw new Error("Le fichier géographique n'est pas valide.");
        }

        if (actif) {
          setDonneesGeo(geojson.features);
          setErreurGeo("");
        }
      } catch (error) {
        if (actif) setErreurGeo(error.message);
      } finally {
        if (actif) setChargementGeo(false);
      }
    };

    chargerDonnees();

    return () => {
      actif = false;
    };
  }, []);

  const regions = useMemo(
    () =>
      [
        ...new Set(
          donneesGeo
            .map((f) => String(f.properties?.REG || "").trim())
            .filter(Boolean)
        ),
      ].sort((a, b) => a.localeCompare(b, "fr")),
    [donneesGeo]
  );

  const departements = useMemo(() => {
    if (!regionSelectionnee) return [];

    return [
      ...new Set(
        donneesGeo
          .filter(
            (f) =>
              String(f.properties?.REG || "").trim() === regionSelectionnee
          )
          .map((f) => String(f.properties?.DEPT || "").trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b, "fr"));
  }, [donneesGeo, regionSelectionnee]);

  const communes = useMemo(() => {
    if (!regionSelectionnee || !departementSelectionne) return [];

    return [
      ...new Set(
        donneesGeo
          .filter(
            (f) =>
              String(f.properties?.REG || "").trim() === regionSelectionnee &&
              String(f.properties?.DEPT || "").trim() === departementSelectionne
          )
          .map((f) => String(f.properties?.CCRCA || "").trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b, "fr"));
  }, [donneesGeo, regionSelectionnee, departementSelectionne]);

  const listePointeurs = useMemo(
    () =>
      [
        ...new Set(
          nomsPointeurs
            .split(",")
            .map((nom) => nom.trim())
            .filter(Boolean)
        ),
      ],
    [nomsPointeurs]
  );

  const nombrePointeurs = useMemo(() => {
    const noms = new Set();

    secteurs.forEach((secteur) => {
      (secteur.pointeurs || []).forEach((pointeur) => {
        const nom =
          typeof pointeur === "string" ? pointeur : pointeur?.nom;

        if (nom) noms.add(normaliserNom(nom));
      });
    });

    return noms.size;
  }, [secteurs]);

  const trouverCoordonnees = (nom) =>
    pointeursCoordonnees.find(
      (p) => normaliserNom(p.nom) === normaliserNom(nom)
    );

  const trouverCarrieresDuPointeur = (pointeur) => {
    if (!pointeur || typeof pointeur === "string") return [];

    const ids = pointeur.carrieresIds || pointeur.carrieres || [];

    return carrieres.filter((carriere) =>
      ids.some((id) => String(id) === String(carriere.id))
    );
  };

  const sauvegarderSecteurs = (nouvelleListe) => {
    try {
      localStorage.setItem(
        "organisationPointeurs",
        JSON.stringify(nouvelleListe)
      );

      setSecteurs(nouvelleListe);
      window.dispatchEvent(new Event("pointeurs-updated"));
    } catch (error) {
      alert("Impossible d'enregistrer les secteurs : " + error.message);
    }
  };

  const changerCoordonnee = (nom, champ, valeur) => {
    const cle = normaliserNom(nom);
    const existant = trouverCoordonnees(nom);

    setCoordonneesFormulaire((ancien) => ({
      ...ancien,
      [cle]: {
        est: ancien[cle]?.est ?? existant?.est ?? "",
        nord: ancien[cle]?.nord ?? existant?.nord ?? "",
        zone: ancien[cle]?.zone ?? existant?.zone ?? "28",
        [champ]: valeur,
      },
    }));
  };

  const changerCarrieresPointeur = (nom, carriereId) => {
    const cle = normaliserNom(nom);

    setAffectationsCarrieres((anciennes) => {
      const selection = anciennes[cle] || [];
      const id = String(carriereId);

      return {
        ...anciennes,
        [cle]: selection.includes(id)
          ? selection.filter((element) => element !== id)
          : [...selection, id],
      };
    });
  };

  const reinitialiserFormulaire = () => {
    setRegionSelectionnee("");
    setDepartementSelectionne("");
    setCommunesSelectionnees([]);
    setChefSecteur("");
    setNomsPointeurs("");
    setCoordonneesFormulaire({});
    setAffectationsCarrieres({});
    setEditionId(null);
    setFormulaireOuvert(false);
  };

  const ouvrirNouveauSecteur = () => {
    reinitialiserFormulaire();
    setFormulaireOuvert(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changerCommune = (commune) => {
    setCommunesSelectionnees((anciennes) =>
      anciennes.includes(commune)
        ? anciennes.filter((c) => c !== commune)
        : [...anciennes, commune]
    );
  };

  const enregistrerSecteur = (e) => {
    e.preventDefault();

    if (!regionSelectionnee || !departementSelectionne) {
      alert("Veuillez sélectionner une région et un département.");
      return;
    }

    if (communesSelectionnees.length === 0) {
      alert("Veuillez sélectionner au moins une commune.");
      return;
    }

    if (listePointeurs.length === 0) {
      alert("Veuillez renseigner au moins un pointeur.");
      return;
    }

    if (
      !listePointeurs.some(
        (nom) => normaliserNom(nom) === normaliserNom(chefSecteur)
      )
    ) {
      alert("Veuillez choisir le chef de secteur parmi les pointeurs.");
      return;
    }

    const nouvellesCoordonnees = [...pointeursCoordonnees];

    for (const nom of listePointeurs) {
      const cle = normaliserNom(nom);
      const saisie = coordonneesFormulaire[cle];
      const ancienne = trouverCoordonnees(nom);

      const est = saisie?.est ?? ancienne?.est ?? "";
      const nord = saisie?.nord ?? ancienne?.nord ?? "";
      const zone = saisie?.zone ?? ancienne?.zone ?? "28";

      if (
        (String(est).trim() === "") !== (String(nord).trim() === "")
      ) {
        alert(`Veuillez renseigner X et Y ensemble pour ${nom}.`);
        return;
      }

      if (String(est).trim() !== "" && String(nord).trim() !== "") {
        const x = Number(est);
        const y = Number(nord);

        if (
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          x < 100000 ||
          x > 900000 ||
          y < 0 ||
          y > 10000000 ||
          !["28", "29"].includes(String(zone))
        ) {
          alert(`Les coordonnées UTM de ${nom} ne sont pas valides.`);
          return;
        }

        const nouvelEnregistrement = {
          id: ancienne?.id || Date.now() + nouvellesCoordonnees.length,
          nom,
          est: x,
          nord: y,
          zone: String(zone),
        };

        const index = nouvellesCoordonnees.findIndex(
          (p) => normaliserNom(p.nom) === cle
        );

        if (index >= 0) {
          nouvellesCoordonnees[index] = {
            ...nouvellesCoordonnees[index],
            ...nouvelEnregistrement,
          };
        } else {
          nouvellesCoordonnees.push(nouvelEnregistrement);
        }
      }
    }

    // Chaque pointeur conserve ses propres carrières sélectionnées.
    const pointeursAvecCarrieres = listePointeurs.map((nom) => ({
      nom,
      carrieresIds: (affectationsCarrieres[normaliserNom(nom)] || [])
        .filter((id) =>
          carrieres.some((carriere) => String(carriere.id) === String(id))
        ),
    }));

    const nouveauSecteur = {
      id: editionId || Date.now(),
      region: regionSelectionnee,
      departement: departementSelectionne,
      communes: communesSelectionnees,
      chefSecteur,
      pointeurs: pointeursAvecCarrieres,
    };

    const nouvelleListe = editionId
      ? secteurs.map((secteur) =>
          secteur.id === editionId ? nouveauSecteur : secteur
        )
      : [...secteurs, nouveauSecteur];

    try {
      localStorage.setItem(
        "pointeursCoordonnees",
        JSON.stringify(nouvellesCoordonnees)
      );

      setPointeursCoordonnees(nouvellesCoordonnees);
      sauvegarderSecteurs(nouvelleListe);
      reinitialiserFormulaire();

      alert(
        editionId
          ? "Le secteur a été modifié."
          : "Le secteur a été enregistré."
      );
    } catch (error) {
      alert("Erreur lors de l'enregistrement : " + error.message);
    }
  };

  const modifierSecteur = (secteur) => {
    setEditionId(secteur.id);
    setRegionSelectionnee(secteur.region || "");
    setDepartementSelectionne(secteur.departement || "");
    setCommunesSelectionnees(secteur.communes || []);
    setChefSecteur(secteur.chefSecteur || "");

    const pointeurs = (secteur.pointeurs || []).map((p) =>
      typeof p === "string" ? { nom: p, carrieresIds: [] } : p
    );

    const noms = pointeurs.map((p) => p.nom).filter(Boolean);
    setNomsPointeurs(noms.join(", "));

    const coordonnees = {};
    const affectations = {};

    noms.forEach((nom) => {
      const ancienne = trouverCoordonnees(nom);

      coordonnees[normaliserNom(nom)] = {
        est: ancienne?.est ?? "",
        nord: ancienne?.nord ?? "",
        zone: String(ancienne?.zone || ancienne?.zoneUTM || "28"),
      };
    });

    pointeurs.forEach((p) => {
      affectations[normaliserNom(p.nom)] = (
        p.carrieresIds || p.carrieres || []
      ).map(String);
    });

    setCoordonneesFormulaire(coordonnees);
    setAffectationsCarrieres(affectations);
    setFormulaireOuvert(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const supprimerSecteur = (id) => {
    if (!window.confirm("Voulez-vous vraiment supprimer ce secteur ?")) {
      return;
    }

    sauvegarderSecteurs(secteurs.filter((s) => s.id !== id));

    if (editionId === id) reinitialiserFormulaire();
  };

  const champCoordonneeStyle = {
    ...champStyle,
    marginTop: "5px",
  };

  return (
    <section className="dashboard">
      <div className="section-heading">
        <div>
          <h2>Gestion des pointeurs</h2>
          <p>Répartition des pointeurs, de leurs carrières et de leurs communes.</p>
        </div>

        <button
          type="button"
          onClick={() =>
            formulaireOuvert
              ? reinitialiserFormulaire()
              : ouvrirNouveauSecteur()
          }
          style={{
            ...boutonStyle,
            background: formulaireOuvert ? "#e2e8f0" : "#16834A",
            color: formulaireOuvert ? "#334155" : "#ffffff",
          }}
        >
          {formulaireOuvert ? "Fermer le formulaire" : "+ Ajouter un secteur"}
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "15px",
          marginBottom: "22px",
        }}
      >
        <div className="stat-card">
          <div className="stat-icon orange">♙</div>
          <span>Total des pointeurs</span>
          <strong>{nombrePointeurs}</strong>
          <small>Pointeurs enregistrés</small>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">▤</div>
          <span>Secteurs organisés</span>
          <strong>{secteurs.length}</strong>
          <small>Secteurs enregistrés</small>
        </div>
      </div>

      {formulaireOuvert && (
        <div
          style={{
            background: "#ffffff",
            color: "#1e293b",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "22px",
            marginBottom: "22px",
            boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            {editionId ? "Modifier un secteur" : "Ajouter un secteur"}
          </h3>

          <form onSubmit={enregistrerSecteur}>
            <div style={{ marginBottom: "20px" }}>
              <label style={{ fontWeight: 600, display: "block" }}>
                1. Région
              </label>
              <select
                value={regionSelectionnee}
                onChange={(e) => {
                  setRegionSelectionnee(e.target.value);
                  setDepartementSelectionne("");
                  setCommunesSelectionnees([]);
                }}
                style={champStyle}
                required
              >
                <option value="">Sélectionner une région</option>
                {regions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={{ fontWeight: 600, display: "block" }}>
                2. Département
              </label>
              <select
                value={departementSelectionne}
                onChange={(e) => {
                  setDepartementSelectionne(e.target.value);
                  setCommunesSelectionnees([]);
                }}
                disabled={!regionSelectionnee}
                style={champStyle}
                required
              >
                <option value="">Sélectionner un département</option>
                {departements.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={{ fontWeight: 600, display: "block" }}>
                3. Communes couvertes
              </label>

              {chargementGeo ? (
                <p>Chargement des communes...</p>
              ) : erreurGeo ? (
                <p style={{ color: "#b91c1c" }}>{erreurGeo}</p>
              ) : !departementSelectionne ? (
                <p style={{ color: "#64748b" }}>
                  Choisissez d'abord une région et un département.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                    gap: "9px",
                    marginTop: "12px",
                  }}
                >
                  {communes.map((commune) => (
                    <label
                      key={commune}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                        padding: "11px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "7px",
                        background: communesSelectionnees.includes(commune)
                          ? "#ecfdf5"
                          : "#ffffff",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={communesSelectionnees.includes(commune)}
                        onChange={() => changerCommune(commune)}
                      />
                      {commune}
                    </label>
                  ))}
                </div>
              )}

              <small style={{ color: "#64748b" }}>
                Plusieurs communes peuvent être sélectionnées.
                {communesSelectionnees.length > 0 &&
                  ` ${communesSelectionnees.length} sélectionnée(s).`}
              </small>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={{ fontWeight: 600, display: "block" }}>
                4. Pointeurs affectés
              </label>
              <textarea
                value={nomsPointeurs}
                onChange={(e) => {
                  setNomsPointeurs(e.target.value);
                  setChefSecteur("");
                }}
                placeholder="Exemple : HG, VF, GV"
                rows={3}
                style={{
                  ...champStyle,
                  resize: "vertical",
                  minHeight: "85px",
                }}
              />
              <small style={{ color: "#64748b" }}>
                Séparez les noms par des virgules.
              </small>
            </div>

            {listePointeurs.length > 0 && (
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "9px",
                  padding: "16px",
                  marginBottom: "20px",
                }}
              >
                <h4 style={{ marginTop: 0 }}>
                  5. Informations individuelles des pointeurs
                </h4>

                <p style={{ color: "#64748b", fontSize: "13px" }}>
                  Pour chaque pointeur, renseignez ses coordonnées de résidence
                  et sélectionnez les carrières qu'il gère parmi celles déjà
                  enregistrées.
                </p>

                {listePointeurs.map((nom) => {
                  const ancienne = trouverCoordonnees(nom);
                  const saisie =
                    coordonneesFormulaire[normaliserNom(nom)] || {};

                  const est = saisie.est ?? ancienne?.est ?? "";
                  const nord = saisie.nord ?? ancienne?.nord ?? "";
                  const zone = saisie.zone ?? ancienne?.zone ?? "28";
                  const cle = normaliserNom(nom);
                  const selection = affectationsCarrieres[cle] || [];

                  return (
                    <div
                      key={cle}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        padding: "15px",
                        marginTop: "12px",
                      }}
                    >
                      <strong style={{ color: "#16834A", fontSize: "15px" }}>
                        {nom}
                      </strong>

                      <h5 style={{ margin: "14px 0 5px" }}>
                        Coordonnées de résidence
                      </h5>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                          gap: "12px",
                        }}
                      >
                        <label style={{ fontSize: "13px", fontWeight: 600 }}>
                          X — Est
                          <input
                            type="number"
                            value={est}
                            onChange={(e) =>
                              changerCoordonnee(nom, "est", e.target.value)
                            }
                            placeholder="Ex. 250000"
                            style={champCoordonneeStyle}
                          />
                        </label>

                        <label style={{ fontSize: "13px", fontWeight: 600 }}>
                          Y — Nord
                          <input
                            type="number"
                            value={nord}
                            onChange={(e) =>
                              changerCoordonnee(nom, "nord", e.target.value)
                            }
                            placeholder="Ex. 1600000"
                            style={champCoordonneeStyle}
                          />
                        </label>

                        <label style={{ fontSize: "13px", fontWeight: 600 }}>
                          Zone UTM
                          <select
                            value={zone}
                            onChange={(e) =>
                              changerCoordonnee(nom, "zone", e.target.value)
                            }
                            style={champCoordonneeStyle}
                          >
                            <option value="28">28N</option>
                            <option value="29">29N</option>
                          </select>
                        </label>
                      </div>

                      <small style={{ color: "#64748b" }}>
                        {ancienne?.est && ancienne?.nord
                          ? "Coordonnées déjà enregistrées."
                          : "Aucune coordonnée enregistrée pour ce pointeur."}
                      </small>

                      <h5 style={{ margin: "18px 0 8px" }}>
                        Carrières gérées par {nom}
                      </h5>

                      {carrieres.length === 0 ? (
                        <p style={{ color: "#b45309", fontSize: "13px" }}>
                          Aucune carrière n'est enregistrée. Ajoutez d'abord
                          des carrières dans le module « Carrières ».
                        </p>
                      ) : (
                        <>
                          <p style={{ color: "#64748b", fontSize: "12px" }}>
                            Cochez toutes les carrières dont ce pointeur assure
                            le suivi.
                          </p>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                              gap: "8px",
                            }}
                          >
                            {carrieres.map((carriere) => (
                              <label
                                key={String(carriere.id)}
                                style={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  gap: "9px",
                                  padding: "10px",
                                  border: "1px solid #cbd5e1",
                                  borderRadius: "7px",
                                  background: selection.includes(String(carriere.id))
                                    ? "#ecfdf5"
                                    : "#ffffff",
                                  cursor: "pointer",
                                  fontSize: "13px",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={selection.includes(String(carriere.id))}
                                  onChange={() =>
                                    changerCarrieresPointeur(nom, carriere.id)
                                  }
                                  style={{ marginTop: "2px" }}
                                />
                                <span>
                                  <strong>{carriere.nom || "Carrière sans nom"}</strong>
                                  <span
                                    style={{
                                      display: "block",
                                      color: "#64748b",
                                      marginTop: "3px",
                                    }}
                                  >
                                    {carriere.commune || "Commune non renseignée"}
                                    {carriere.referenceAutorisation
                                      ? ` — ${carriere.referenceAutorisation}`
                                      : ""}
                                  </span>
                                </span>
                              </label>
                            ))}
                          </div>

                          <small style={{ color: "#16834A", display: "block", marginTop: "8px" }}>
                            {selection.length} carrière(s) sélectionnée(s).
                          </small>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ marginBottom: "20px" }}>
              <label style={{ fontWeight: 600, display: "block" }}>
                6. Chef de secteur
              </label>
              <select
                value={chefSecteur}
                onChange={(e) => setChefSecteur(e.target.value)}
                disabled={listePointeurs.length === 0}
                style={champStyle}
                required
              >
                <option value="">Choisir le chef de secteur</option>
                {listePointeurs.map((nom) => (
                  <option key={nom} value={nom}>{nom}</option>
                ))}
              </select>
              <small style={{ color: "#64748b" }}>
                Désignation utilisée uniquement pour faciliter la coordination.
              </small>
            </div>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="submit"
                disabled={chargementGeo || Boolean(erreurGeo)}
                style={{
                  ...boutonStyle,
                  background: "#16834A",
                  color: "#ffffff",
                  opacity: chargementGeo || erreurGeo ? 0.5 : 1,
                }}
              >
                {editionId
                  ? "Enregistrer les modifications"
                  : "Enregistrer le secteur"}
              </button>

              <button
                type="button"
                onClick={reinitialiserFormulaire}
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
        </div>
      )}

      <div
        style={{
          background: "#ffffff",
          color: "#1e293b",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          padding: "22px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          Répartition des secteurs ({secteurs.length})
        </h3>

        {secteurs.length === 0 ? (
          <div
            style={{
              padding: "30px 15px",
              textAlign: "center",
              color: "#64748b",
              background: "#f8fafc",
              borderRadius: "9px",
            }}
          >
            <div style={{ fontSize: "30px", marginBottom: "10px" }}>♙</div>
            <strong>Aucun secteur enregistré</strong>
            <p style={{ fontSize: "13px" }}>
              Utilisez le bouton « Ajouter un secteur » pour commencer.
            </p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "15px" }}>
            {secteurs.map((secteur) => (
              <div
                key={secteur.id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  padding: "18px",
                  background: "#fcfcfd",
                  color: "#1e293b",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ flex: 1, minWidth: "220px" }}>
                    <h3 style={{ margin: "0 0 14px", color: "#16834A" }}>
                      {(secteur.communes || []).join(", ")}
                    </h3>

                    <p>
                      <strong>Région :</strong> {secteur.region || "Non renseignée"}
                    </p>
                    <p>
                      <strong>Département :</strong> {secteur.departement || "Non renseigné"}
                    </p>
                    <p>
                      <strong>Chef de secteur :</strong> {secteur.chefSecteur || "Non renseigné"}
                    </p>
                    <p style={{ marginBottom: "8px" }}>
                      <strong>Pointeurs, résidences et carrières gérées :</strong>
                    </p>

                    <div style={{ display: "grid", gap: "9px" }}>
                      {(secteur.pointeurs || []).map((p, index) => {
                        const pointeur =
                          typeof p === "string" ? { nom: p } : p;

                        const nom = pointeur?.nom;
                        const coord = trouverCoordonnees(nom);
                        const carrieresDuPointeur =
                          trouverCarrieresDuPointeur(pointeur);

                        return (
                          <div
                            key={`${normaliserNom(nom)}-${index}`}
                            style={{
                              padding: "11px",
                              background: "#f8fafc",
                              borderRadius: "7px",
                              fontSize: "13px",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (!coord) {
                                  alert(
                                    `Aucune coordonnée de résidence n'est enregistrée pour ${nom}.`
                                  );
                                  return;
                                }

                                sessionStorage.setItem(
                                  "pointeur-a-localiser",
                                  nom
                                );

                                window.dispatchEvent(
                                  new Event("changer-page-carte")
                                );
                              }}
                              disabled={!coord}
                              title={
                                coord
                                  ? "Afficher la résidence sur la carte"
                                  : "Aucune coordonnée enregistrée"
                              }
                              style={{
                                border: "none",
                                padding: 0,
                                background: "transparent",
                                color: coord ? "#16834A" : "#64748b",
                                fontWeight: 700,
                                cursor: coord ? "pointer" : "default",
                                textAlign: "left",
                                textDecoration: coord ? "underline" : "none",
                                fontSize: "13px",
                              }}
                            >
                              {nom}
                              {coord ? " — Voir sur la carte" : ""}
                            </button>

                            <span
                              style={{
                                display: "block",
                                marginTop: "4px",
                                color: coord ? "#16834A" : "#94a3b8",
                              }}
                            >
                              {coord
                                ? `Résidence : X ${coord.est}, Y ${coord.nord}, zone ${coord.zone || coord.zoneUTM || "28"}N`
                                : "Position de résidence non renseignée"}
                            </span>

                            <div style={{ marginTop: "8px" }}>
                              <strong>Carrières gérées :</strong>

                              {carrieresDuPointeur.length > 0 ? (
                                <ul style={{ margin: "5px 0 0", paddingLeft: "20px" }}>
                                  {carrieresDuPointeur.map((carriere) => (
                                    <li key={String(carriere.id)}>
                                      {carriere.nom || "Carrière sans nom"}
                                      {carriere.commune
                                        ? ` — ${carriere.commune}`
                                        : ""}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <span style={{ color: "#94a3b8", marginLeft: "5px" }}>
                                  Aucune carrière affectée
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => modifierSecteur(secteur)}
                      style={{
                        ...boutonStyle,
                        background: "#dbeafe",
                        color: "#1d4ed8",
                      }}
                    >
                      Modifier
                    </button>

                    <button
                      type="button"
                      onClick={() => supprimerSecteur(secteur.id)}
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
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}