
import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  Pane,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import proj4 from "proj4";
import "leaflet/dist/leaflet.css";

// --------------------------------------------------
// NORMALISER LES PERIMETRES GEOJSON
// --------------------------------------------------

function normaliserPerimetre(perimetre) {
  if (!perimetre) return null;

  if (
    perimetre.type === "FeatureCollection" &&
    Array.isArray(perimetre.features)
  ) {
    return perimetre;
  }

  if (perimetre.type === "Feature") {
    return {
      type: "FeatureCollection",
      features: [perimetre],
    };
  }

  if (perimetre.type && perimetre.coordinates) {
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: perimetre,
        },
      ],
    };
  }

  return null;
}

// --------------------------------------------------
// LIRE LES DONNEES ENREGISTREES
// --------------------------------------------------

function lireStockage(cle) {
  try {
    const donnees = JSON.parse(localStorage.getItem(cle) || "[]");
    return Array.isArray(donnees) ? donnees : [];
  } catch {
    return [];
  }
}

// --------------------------------------------------
// NORMALISER LES NOMS
// --------------------------------------------------

function nettoyer(valeur) {
  return String(valeur || "").trim().toLowerCase();
}

// --------------------------------------------------
// COMPARER LES IDENTIFIANTS
// --------------------------------------------------

function memeIdentifiant(a, b) {
  return String(a ?? "") === String(b ?? "");
}

// --------------------------------------------------
// EXTRAIRE LE NOM D'UN POINTEUR
// --------------------------------------------------

function obtenirNomPointeur(pointeur) {
  return typeof pointeur === "string"
    ? pointeur
    : pointeur?.nom || "";
}

// --------------------------------------------------
// CONVERTIR LES COORDONNEES UTM
// --------------------------------------------------

function convertirUTM(pointeur) {
  const est = Number(pointeur.est);
  const nord = Number(pointeur.nord);
  const zone = String(
    pointeur.zone || pointeur.zoneUTM || "28"
  ).replace(/N$/i, "");

  if (
    !Number.isFinite(est) ||
    !Number.isFinite(nord) ||
    est < 100000 ||
    est > 900000 ||
    nord < 0 ||
    nord > 10000000 ||
    !["28", "29"].includes(zone)
  ) {
    return null;
  }

  try {
    const projectionUTM =
      `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`;

    const resultat = proj4(
      projectionUTM,
      "EPSG:4326",
      [est, nord]
    );

    const longitude = resultat[0];
    const latitude = resultat[1];

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return null;
    }

    return {
      latitude,
      longitude,
    };
  } catch {
    return null;
  }
}

// --------------------------------------------------
// RECUPERER LES CARRIERES AFFECTEES A UN POINTEUR
// --------------------------------------------------

function obtenirCarrieresDuPointeur(pointeurSecteur, carrieres) {
  if (!pointeurSecteur || typeof pointeurSecteur === "string") {
    return [];
  }

  const ids = Array.isArray(pointeurSecteur.carrieresIds)
    ? pointeurSecteur.carrieresIds
    : Array.isArray(pointeurSecteur.carrieres)
      ? pointeurSecteur.carrieres
      : [];

  return carrieres.filter((carriere) =>
    ids.some((id) => memeIdentifiant(id, carriere.id))
  );
}

// --------------------------------------------------
// PETITE ICONE DES RESIDENCES DES POINTEURS
// --------------------------------------------------

const iconePointeur = L.divIcon({
  className: "pointeur-marker",
  html: `
    <div style="
      width: 24px;
      height: 24px;
      background: #16834A;
      border: 2px solid white;
      border-radius: 50%;
      box-shadow: 0 2px 5px rgba(0,0,0,0.30);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 12px;
      font-weight: bold;
      line-height: 1;
    ">♙</div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

// --------------------------------------------------
// ZOOM SUR LA SELECTION
// --------------------------------------------------

function ZoomSelection({ limites }) {
  const map = useMap();

  useEffect(() => {
    if (limites && limites.isValid()) {
      map.fitBounds(limites, { padding: [30, 30] });
    }
  }, [limites, map]);

  return null;
}

// --------------------------------------------------
// COMPOSANT PRINCIPAL
// --------------------------------------------------

export default function Carte() {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState("");

  const [region, setRegion] = useState("");
  const [departement, setDepartement] = useState("");
  const [commune, setCommune] = useState("");

  const [zoneCliquee, setZoneCliquee] = useState(null);
  const [carriereCliquee, setCarriereCliquee] = useState(null);
  const [pointeurClique, setPointeurClique] = useState(null);
  const [limites, setLimites] = useState(null);

  const [carrieres, setCarrieres] = useState(() =>
    lireStockage("carrieres")
  );

  const [secteurs, setSecteurs] = useState(() =>
    lireStockage("organisationPointeurs")
  );

  const [pointeursCoordonnees, setPointeursCoordonnees] = useState(() =>
    lireStockage("pointeursCoordonnees")
  );

  // --------------------------------------------------
  // ACTUALISER LES DONNEES
  // --------------------------------------------------

  useEffect(() => {
    const actualiser = () => {
      setCarrieres(lireStockage("carrieres"));
      setSecteurs(lireStockage("organisationPointeurs"));
      setPointeursCoordonnees(
        lireStockage("pointeursCoordonnees")
      );
    };

    window.addEventListener("focus", actualiser);
    window.addEventListener("storage", actualiser);
    window.addEventListener("carrieres-updated", actualiser);
    window.addEventListener("pointeurs-updated", actualiser);

    return () => {
      window.removeEventListener("focus", actualiser);
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("carrieres-updated", actualiser);
      window.removeEventListener("pointeurs-updated", actualiser);
    };
  }, []);

  // --------------------------------------------------
  // CHARGER LE GEOJSON DU SENEGAL
  // --------------------------------------------------

  useEffect(() => {
    fetch("/donnees/senegal.geojson")
      .then((reponse) => {
        if (!reponse.ok) {
          throw new Error("Impossible de trouver le fichier GeoJSON.");
        }

        return reponse.json();
      })
      .then((geojson) => {
        if (!geojson.features) {
          throw new Error("Le fichier GeoJSON ne contient aucune zone.");
        }

        setDonnees(geojson);
      })
      .catch((e) => setErreur(e.message));
  }, []);

  // --------------------------------------------------
  // LISTE DES REGIONS
  // --------------------------------------------------

  const regions = useMemo(() => {
    if (!donnees) return [];

    return [
      ...new Set(
        donnees.features
          .map((f) => f.properties.REG)
          .filter(Boolean)
      ),
    ].sort();
  }, [donnees]);

  // --------------------------------------------------
  // LISTE DES DEPARTEMENTS
  // --------------------------------------------------

  const departements = useMemo(() => {
    if (!donnees || !region) return [];

    return [
      ...new Set(
        donnees.features
          .filter((f) => f.properties.REG === region)
          .map((f) => f.properties.DEPT)
          .filter(Boolean)
      ),
    ].sort();
  }, [donnees, region]);

  // --------------------------------------------------
  // LISTE DES COMMUNES
  // --------------------------------------------------

  const communes = useMemo(() => {
    if (!donnees || !region || !departement) return [];

    return [
      ...new Set(
        donnees.features
          .filter(
            (f) =>
              f.properties.REG === region &&
              f.properties.DEPT === departement
          )
          .map((f) => f.properties.CCRCA)
          .filter(Boolean)
      ),
    ].sort();
  }, [donnees, region, departement]);

  // --------------------------------------------------
  // FILTRER LES LIMITES ADMINISTRATIVES
  // --------------------------------------------------

  const donneesFiltrees = useMemo(() => {
    if (!donnees) return null;

    const features = donnees.features.filter((f) => {
      const p = f.properties;

      if (region && p.REG !== region) return false;
      if (departement && p.DEPT !== departement) return false;
      if (commune && p.CCRCA !== commune) return false;

      return true;
    });

    return {
      type: "FeatureCollection",
      features,
    };
  }, [donnees, region, departement, commune]);

  // --------------------------------------------------
  // PREPARER LES PERIMETRES DES CARRIERES
  // --------------------------------------------------

  const carrieresPreparees = useMemo(() => {
    return carrieres.map((carriere) => ({
      ...carriere,
      geojsonCarte: normaliserPerimetre(carriere.perimetre),
    }));
  }, [carrieres]);

  // --------------------------------------------------
  // FILTRER LES CARRIERES
  // --------------------------------------------------

  const carrieresFiltrees = useMemo(() => {
    return carrieresPreparees.filter((carriere) => {
      if (
        region &&
        nettoyer(carriere.region) !== nettoyer(region)
      ) return false;

      if (
        departement &&
        nettoyer(carriere.departement) !== nettoyer(departement)
      ) return false;

      if (
        commune &&
        nettoyer(carriere.commune) !== nettoyer(commune)
      ) return false;

      return true;
    });
  }, [carrieresPreparees, region, departement, commune]);

  const carrieresAvecPerimetre = carrieresFiltrees.filter(
    (carriere) =>
      carriere.geojsonCarte &&
      carriere.geojsonCarte.features.length > 0
  );

  // --------------------------------------------------
  // PREPARER LES POINTEURS POUR LA CARTE
  // --------------------------------------------------

  const pointeursPreparees = useMemo(() => {
    const resultat = [];

    (pointeursCoordonnees || []).forEach((pointeur) => {
      const position = convertirUTM(pointeur);

      if (!position || !pointeur.nom) return;

      const secteursDuPointeur = (secteurs || []).filter((secteur) =>
        (secteur.pointeurs || []).some((element) => {
          const nomPointeur = obtenirNomPointeur(element);

          return nettoyer(nomPointeur) === nettoyer(pointeur.nom);
        })
      );

      const secteursFiltres = secteursDuPointeur
        .filter((secteur) => {
          if (
            region &&
            nettoyer(secteur.region) !== nettoyer(region)
          ) return false;

          if (
            departement &&
            nettoyer(secteur.departement) !== nettoyer(departement)
          ) return false;

          if (
            commune &&
            !(secteur.communes || []).some(
              (nom) => nettoyer(nom) === nettoyer(commune)
            )
          ) return false;

          return true;
        })
        .map((secteur) => {
          const elementPointeur = (secteur.pointeurs || []).find(
            (element) =>
              nettoyer(obtenirNomPointeur(element)) ===
              nettoyer(pointeur.nom)
          );

          return {
            ...secteur,
            carrieresAffectees: obtenirCarrieresDuPointeur(
              elementPointeur,
              carrieres
            ),
          };
        });

      if (secteursFiltres.length === 0) return;

      resultat.push({
        ...pointeur,
        ...position,
        secteurs: secteursFiltres,
      });
    });

    return resultat;
  }, [
    pointeursCoordonnees,
    secteurs,
    carrieres,
    region,
    departement,
    commune,
  ]);

  // --------------------------------------------------
  // ZOOM AUTOMATIQUE SUR LES LIMITES
  // --------------------------------------------------

  useEffect(() => {
    if (!donneesFiltrees || donneesFiltrees.features.length === 0) {
      setLimites(null);
      return;
    }

    const couche = L.geoJSON(donneesFiltrees);
    const bounds = couche.getBounds();

    if (bounds.isValid()) {
      setLimites(bounds);
    }
  }, [donneesFiltrees]);

  // --------------------------------------------------
  // STYLE DES LIMITES ADMINISTRATIVES
  // --------------------------------------------------

  const styleZone = (feature) => {
    const p = feature.properties;

    const selectionnee =
      zoneCliquee &&
      p.CCRCA === zoneCliquee.nom &&
      p.DEPT === zoneCliquee.departement &&
      p.REG === zoneCliquee.region;

    return {
      color: selectionnee ? "#64748b" : "#cbd5e1",
      weight: selectionnee ? 2 : 1,
      opacity: selectionnee ? 0.8 : 0.45,
      fill: true,
      fillColor: "#ffffff",
      fillOpacity: 0,
      interactive: true,
      bubblingMouseEvents: false,
    };
  };

  // --------------------------------------------------
  // STYLE DES CARRIERES
  // --------------------------------------------------

  const styleCarriere = {
    color: "#dc2626",
    weight: 4,
    opacity: 1,
    fill: true,
    fillColor: "#ef4444",
    fillOpacity: 0.35,
    interactive: true,
    bubblingMouseEvents: false,
  };

  // --------------------------------------------------
  // SELECTION D'UNE ZONE ADMINISTRATIVE
  // --------------------------------------------------

  const gererClic = (feature, layer) => {
    layer.on("click", () => {
      const p = feature.properties;
      const nom = p.CCRCA || p.Name || "Zone inconnue";
      const bounds = layer.getBounds();

      setCarriereCliquee(null);
      setPointeurClique(null);

      setZoneCliquee({
        nom,
        departement: p.DEPT || "Non renseigné",
        region: p.REG || "Non renseignée",
        superficie: p.SUP_HA || "Non renseignée",
        latitude: bounds.isValid()
          ? bounds.getCenter().lat.toFixed(5)
          : "",
        longitude: bounds.isValid()
          ? bounds.getCenter().lng.toFixed(5)
          : "",
      });

      if (bounds.isValid()) {
        setLimites(bounds);
      }
    });

    layer.on("mouseover", () => {
      layer.setStyle({
        weight: 3,
        fillOpacity: 0.20,
      });
    });

    layer.on("mouseout", () => {
      layer.setStyle(styleZone(feature));
    });
  };

  // --------------------------------------------------
  // SELECTION D'UNE CARRIERE
  // --------------------------------------------------

  const gererClicCarriere = (carriere) => {
    return (feature, layer) => {
      layer.on("click", () => {
        const bounds = layer.getBounds();

        setZoneCliquee(null);
        setPointeurClique(null);
        setCarriereCliquee(carriere);

        if (bounds.isValid()) {
          setLimites(bounds);
        }
      });

      layer.on("mouseover", () => {
        layer.setStyle({
          weight: 5,
          opacity: 1,
        });
      });

      layer.on("mouseout", () => {
        layer.setStyle(styleCarriere);
      });
    };
  };

  // --------------------------------------------------
  // SELECTION D'UN POINTEUR
  // --------------------------------------------------

  const selectionnerPointeur = (pointeur) => {
    setZoneCliquee(null);
    setCarriereCliquee(null);
    setPointeurClique(pointeur);

    setLimites(
      L.latLngBounds([
        [pointeur.latitude, pointeur.longitude],
      ]).pad(0.08)
    );
  };

  // --------------------------------------------------
  // RECEVOIR UN POINTEUR DEPUIS LE MODULE POINTEURS
  // --------------------------------------------------

  useEffect(() => {
    const nomDemande = sessionStorage.getItem("pointeur-a-localiser");

    if (!nomDemande || pointeursPreparees.length === 0) return;

    const pointeur = pointeursPreparees.find(
      (p) => nettoyer(p.nom) === nettoyer(nomDemande)
    );

    if (!pointeur) return;

    selectionnerPointeur(pointeur);
    sessionStorage.removeItem("pointeur-a-localiser");
  }, [pointeursPreparees]);

  // --------------------------------------------------
  // FERMER LE PANNEAU
  // --------------------------------------------------

  const fermerPanneau = () => {
    setZoneCliquee(null);
    setCarriereCliquee(null);
    setPointeurClique(null);
  };

  // --------------------------------------------------
  // REINITIALISER
  // --------------------------------------------------

  const reinitialiser = () => {
    setRegion("");
    setDepartement("");
    setCommune("");
    setZoneCliquee(null);
    setCarriereCliquee(null);
    setPointeurClique(null);
    setLimites(null);
  };

  if (erreur) {
    return <p>Erreur de chargement de la carte : {erreur}</p>;
  }

  if (!donnees) {
    return <p>Chargement de la carte du Sénégal...</p>;
  }

  // --------------------------------------------------
  // AFFICHAGE
  // --------------------------------------------------

  return (
    <div style={{ width: "100%" }}>
      {/* FILTRES */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px",
          marginBottom: "16px",
          background: "#ffffff",
          padding: "16px",
          borderRadius: "10px",
          border: "1px solid #e5e7eb",
        }}
      >
        <div>
          <label>Région</label>
          <select
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setDepartement("");
              setCommune("");
              fermerPanneau();
            }}
            style={styleSelect}
          >
            <option value="">Sélectionner une région</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        <div>
          <label>Département</label>
          <select
            value={departement}
            disabled={!region}
            onChange={(e) => {
              setDepartement(e.target.value);
              setCommune("");
              fermerPanneau();
            }}
            style={styleSelect}
          >
            <option value="">Sélectionner un département</option>
            {departements.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div>
          <label>Commune</label>
          <select
            value={commune}
            disabled={!departement}
            onChange={(e) => {
              setCommune(e.target.value);
              fermerPanneau();
            }}
            style={styleSelect}
          >
            <option value="">Sélectionner une commune</option>
            {communes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", alignItems: "end" }}>
          <button
            type="button"
            onClick={reinitialiser}
            style={styleButton}
          >
            Réinitialiser
          </button>
        </div>
      </div>

      {/* COMPTEURS */}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "10px",
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        <span>
          {region || "Aucune région sélectionnée"}
          {departement ? " / " + departement : ""}
          {commune ? " / " + commune : ""}
        </span>

        <span>
          {donneesFiltrees?.features.length || 0} limite(s) affichée(s)
          {" — "}
          {carrieresFiltrees.length} carrière(s)
          {" — "}
          {carrieresAvecPerimetre.length} avec périmètre
          {" — "}
          {pointeursPreparees.length} pointeur(s) sur la carte
        </span>
      </div>

      {/* CARTE ET PANNEAU */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            zoneCliquee || carriereCliquee || pointeurClique
              ? "minmax(0, 1fr) 290px"
              : "minmax(0, 1fr)",
          gap: "16px",
          alignItems: "stretch",
        }}
      >
        <div
          style={{
            height: "600px",
            minWidth: 0,
            borderRadius: "12px",
            overflow: "hidden",
            border: "1px solid #e5e7eb",
          }}
        >
          <MapContainer
            center={[14.5, -14.5]}
            zoom={7}
            style={{ width: "100%", height: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* COUCHE ADMINISTRATIVE */}

            <Pane name="adminPane" style={{ zIndex: 410 }}>
              {donneesFiltrees && (
                <GeoJSON
                  key={`${region}-${departement}-${commune}`}
                  data={donneesFiltrees}
                  style={styleZone}
                  onEachFeature={gererClic}
                  interactive={true}
                />
              )}
            </Pane>

            {/* COUCHE DES CARRIERES */}

            <Pane name="carrieresPane" style={{ zIndex: 420 }}>
              {carrieresAvecPerimetre.map((carriere) => (
                <GeoJSON
                  key={carriere.id}
                  data={carriere.geojsonCarte}
                  style={styleCarriere}
                  onEachFeature={gererClicCarriere(carriere)}
                  interactive={true}
                />
              ))}
            </Pane>

            {/* COUCHE DES POINTEURS */}

            <Pane
              name="pointeursPane"
              style={{ zIndex: 650 }}
            >
              {pointeursPreparees.map((pointeur) => (
                <Marker
                  key={pointeur.id || pointeur.nom}
                  position={[
                    pointeur.latitude,
                    pointeur.longitude,
                  ]}
                  icon={iconePointeur}
                  eventHandlers={{
                    click: () => selectionnerPointeur(pointeur),
                  }}
                >
                  <Popup>
                    <div style={{ minWidth: "190px" }}>
                      <strong style={{ color: "#16834A", fontSize: "14px" }}>
                        {pointeur.nom}
                      </strong>

                      {pointeur.secteurs.map((secteur, index) => (
                        <div key={secteur.id || index}>
                          <hr style={{ margin: "7px 0" }} />

                          <p style={{ margin: "5px 0" }}>
                            <strong>Chef de secteur :</strong>{" "}
                            {secteur.chefSecteur || "Non renseigné"}
                          </p>

                          <p style={{ margin: "5px 0" }}>
                            <strong>Communes :</strong>{" "}
                            {(secteur.communes || []).join(", ") || "Non renseignées"}
                          </p>

                          <p style={{ margin: "5px 0" }}>
                            <strong>Carrières :</strong>{" "}
                            {secteur.carrieresAffectees.length
                              ? secteur.carrieresAffectees
                                  .map((c) => c.nom)
                                  .join(", ")
                              : "Aucune carrière affectée"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </Pane>

            <ZoomSelection limites={limites} />
          </MapContainer>
        </div>

        {/* PANNEAU D'INFORMATIONS */}

        {(zoneCliquee || carriereCliquee || pointeurClique) && (
          <aside
            style={{
              background: "#ffffff",
              border: "1px solid #e5e7eb",
              borderRadius: "12px",
              padding: "20px",
              minHeight: "300px",
              overflowY: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <h3 style={{ color: "#16834A", marginTop: 0 }}>
                Informations
              </h3>

              <button
                type="button"
                onClick={fermerPanneau}
                style={{
                  border: "none",
                  background: "#f1f5f9",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            {pointeurClique ? (
              <>
                <h2 style={{ color: "#16834A", fontSize: "20px" }}>
                  {pointeurClique.nom}
                </h2>

                <hr />

                <h4>Secteur(s) concerné(s)</h4>

                {pointeurClique.secteurs.map((secteur, index) => (
                  <div
                    key={secteur.id || index}
                    style={{
                      background: "#f8fafc",
                      padding: "10px",
                      borderRadius: "7px",
                      marginBottom: "9px",
                    }}
                  >
                    <p>
                      <strong>Région :</strong>{" "}
                      {secteur.region || "Non renseignée"}
                    </p>

                    <p>
                      <strong>Département :</strong>{" "}
                      {secteur.departement || "Non renseigné"}
                    </p>

                    <p>
                      <strong>Communes :</strong>{" "}
                      {(secteur.communes || []).join(", ") || "Non renseignées"}
                    </p>

                    <p>
                      <strong>Chef de secteur :</strong>{" "}
                      {secteur.chefSecteur || "Non renseigné"}
                    </p>

                    <hr />

                    <h4 style={{ marginBottom: "8px" }}>
                      Carrières affectées
                    </h4>

                    {secteur.carrieresAffectees.length > 0 ? (
                      <ul style={{ paddingLeft: "20px", marginTop: 0 }}>
                        {secteur.carrieresAffectees.map((carriere) => (
                          <li key={carriere.id} style={{ marginBottom: "5px" }}>
                            {carriere.nom || "Carrière sans nom"}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ color: "#64748b" }}>
                        Aucune carrière affectée à ce pointeur dans ce secteur.
                      </p>
                    )}
                  </div>
                ))}
              </>
            ) : carriereCliquee ? (
              <>
                <h2 style={{ color: "#dc2626", fontSize: "20px" }}>
                  {carriereCliquee.nom}
                </h2>

                <hr />

                <p><strong>Société</strong></p>
                <p>{carriereCliquee.societe || "Non renseignée"}</p>

                <p><strong>Substance exploitée</strong></p>
                <p>{carriereCliquee.substance || "Non renseignée"}</p>

                <p><strong>Région</strong></p>
                <p>{carriereCliquee.region || "Non renseignée"}</p>

                <p><strong>Département</strong></p>
                <p>{carriereCliquee.departement || "Non renseigné"}</p>

                <p><strong>Commune</strong></p>
                <p>{carriereCliquee.commune || "Non renseignée"}</p>

                <p><strong>Superficie</strong></p>
                <p>{carriereCliquee.superficie || "Non renseignée"}</p>

                <p><strong>Fichier du périmètre</strong></p>
                <p>{carriereCliquee.fichierPerimetre || "Non renseigné"}</p>

                <p><strong>Date d'enregistrement</strong></p>
                <p>
                  {carriereCliquee.dateEnregistrement
                    ? new Date(
                        carriereCliquee.dateEnregistrement
                      ).toLocaleDateString("fr-FR")
                    : "Non renseignée"}
                </p>
              </>
            ) : (
              <>
                <h2 style={{ color: "#1e293b", fontSize: "20px" }}>
                  {zoneCliquee.nom}
                </h2>

                <hr />

                <p><strong>Région</strong></p>
                <p>{zoneCliquee.region}</p>

                <p><strong>Département</strong></p>
                <p>{zoneCliquee.departement}</p>

                <p><strong>Superficie</strong></p>
                <p>
                  {zoneCliquee.superficie
                    ? `${zoneCliquee.superficie} ha`
                    : "Non renseignée"}
                </p>

                <p><strong>Latitude</strong></p>
                <p>{zoneCliquee.latitude}</p>

                <p><strong>Longitude</strong></p>
                <p>{zoneCliquee.longitude}</p>
              </>
            )}
          </aside>
        )}
      </div>

      {/* LEGENDE */}

      <div
        style={{
          display: "flex",
          gap: "20px",
          flexWrap: "wrap",
          marginTop: "14px",
          fontSize: "13px",
          color: "#475569",
        }}
      >
        <span>
          <span style={{ color: "#64748b" }}>■</span>
          {" "}Limites administratives
        </span>

        <span>
          <span style={{ color: "#dc2626" }}>■</span>
          {" "}Périmètres des carrières
        </span>

        <span>
          <span style={{ color: "#16834A" }}>♙</span>
          {" "}Résidences des pointeurs
        </span>
      </div>
    </div>
  );
}

// --------------------------------------------------
// STYLE DES LISTES
// --------------------------------------------------

const styleSelect = {
  display: "block",
  width: "100%",
  padding: "10px",
  marginTop: "6px",
  border: "1px solid #cbd5e1",
  borderRadius: "7px",
  backgroundColor: "#ffffff",
  color: "#1e293b",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
  outline: "none",
};

// --------------------------------------------------
// STYLE DU BOUTON
// --------------------------------------------------

const styleButton = {
  width: "100%",
  padding: "11px",
  border: "none",
  borderRadius: "7px",
  background: "#16834A",
  color: "white",
  cursor: "pointer",
};
