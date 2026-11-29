
import { useEffect, useMemo, useState } from "react";
import proj4 from "proj4";
import JSZip from "jszip";
import { kml } from "@tmcw/togeojson";
import area from "@turf/area";
import "./Carriere.css";

// Convertir une superficie en hectares, ares et centiares
const formaterSuperficie = (metresCarres) => {
  const total = Math.round(metresCarres);
  const hectares = Math.floor(total / 10000);
  const ares = Math.floor((total % 10000) / 100);
  const centiares = total % 100;

  return `${hectares} ha ${ares} a ${centiares} ca`;
};

const formulaireInitial = {
  nom: "",
  societe: "",
  responsable: "",
  telephone: "",
  adresse: "",
  referenceAutorisation: "",
  dateDelivrance: "",
  dateExpiration: "",
  substance: "",
  region: "",
  departement: "",
  commune: "",
  zone: "28",
  est: "",
  nord: "",
};

export default function Carriere() {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState("");

  const [formulaire, setFormulaire] = useState(formulaireInitial);

  const [fichier, setFichier] = useState(null);
  const [perimetre, setPerimetre] = useState(null);
  const [superficie, setSuperficie] = useState(null);
  const [superficieManuelle, setSuperficieManuelle] = useState("");

  // Charger les données géographiques du Sénégal
  useEffect(() => {
    fetch("/donnees/senegal.geojson")
      .then((reponse) => {
        if (!reponse.ok) {
          throw new Error("Impossible de charger les données géographiques.");
        }
        return reponse.json();
      })
      .then((geojson) => setDonnees(geojson))
      .catch((e) => setErreur(e.message));
  }, []);

  // Liste des régions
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

  // Départements selon la région choisie
  const departements = useMemo(() => {
    if (!donnees || !formulaire.region) return [];

    return [
      ...new Set(
        donnees.features
          .filter((f) => f.properties.REG === formulaire.region)
          .map((f) => f.properties.DEPT)
          .filter(Boolean)
      ),
    ].sort();
  }, [donnees, formulaire.region]);

  // Communes selon le département choisi
  const communes = useMemo(() => {
    if (!donnees || !formulaire.region || !formulaire.departement) {
      return [];
    }

    return [
      ...new Set(
        donnees.features
          .filter(
            (f) =>
              f.properties.REG === formulaire.region &&
              f.properties.DEPT === formulaire.departement
          )
          .map((f) => f.properties.CCRCA)
          .filter(Boolean)
      ),
    ].sort();
  }, [donnees, formulaire.region, formulaire.departement]);

  // Conversion des coordonnées UTM en latitude et longitude
  const coordonneesGeographiques = useMemo(() => {
    if (!formulaire.est || !formulaire.nord) return null;

    const est = Number(formulaire.est);
    const nord = Number(formulaire.nord);

    if (
      !Number.isFinite(est) ||
      !Number.isFinite(nord) ||
      est < 100000 ||
      est > 900000 ||
      nord < 0 ||
      nord > 10000000
    ) {
      return null;
    }

    try {
      const projectionUTM =
        `+proj=utm +zone=${formulaire.zone} +datum=WGS84 +units=m +no_defs`;

      const resultat = proj4(
        projectionUTM,
        "EPSG:4326",
        [est, nord]
      );

      return {
        longitude: resultat[0].toFixed(6),
        latitude: resultat[1].toFixed(6),
      };
    } catch {
      return null;
    }
  }, [formulaire.est, formulaire.nord, formulaire.zone]);

  // Lire et traiter le fichier du périmètre
  const lirePerimetre = async (e) => {
    const fichierChoisi = e.target.files?.[0];

    if (!fichierChoisi) return;

    setFichier(fichierChoisi);
    setPerimetre(null);
    setSuperficie(null);

    try {
      const extension = fichierChoisi.name
        .split(".")
        .pop()
        .toLowerCase();

      let geojson;

      if (extension === "geojson" || extension === "json") {
        geojson = JSON.parse(await fichierChoisi.text());
      } else if (extension === "kml" || extension === "kmz") {
        let texteKML;

        if (extension === "kmz") {
          const archive = await JSZip.loadAsync(fichierChoisi);

          const fichierKML = Object.values(archive.files).find(
            (element) =>
              !element.dir &&
              element.name.toLowerCase().endsWith(".kml")
          );

          if (!fichierKML) {
            throw new Error(
              "Aucun fichier KML trouvé dans cette archive KMZ."
            );
          }

          texteKML = await fichierKML.async("text");
        } else {
          texteKML = await fichierChoisi.text();
        }

        const documentKML = new DOMParser().parseFromString(
          texteKML,
          "text/xml"
        );

        if (documentKML.querySelector("parsererror")) {
          throw new Error("Le fichier KML n'est pas valide.");
        }

        geojson = kml(documentKML);
      } else {
        throw new Error("Format non pris en charge.");
      }

      if (geojson.type === "Feature") {
        geojson = {
          type: "FeatureCollection",
          features: [geojson],
        };
      }

      if (
        geojson.type !== "FeatureCollection" ||
        !geojson.features
      ) {
        throw new Error(
          "Le fichier ne contient pas de données GeoJSON valides."
        );
      }

      const polygones = geojson.features.filter(
        (feature) =>
          feature.geometry &&
          ["Polygon", "MultiPolygon"].includes(feature.geometry.type)
      );

      if (polygones.length === 0) {
        throw new Error(
          "Aucun contour de carrière trouvé dans le fichier."
        );
      }

      const geojsonPolygones = {
        type: "FeatureCollection",
        features: polygones,
      };

      const surface = area(geojsonPolygones);

      if (!Number.isFinite(surface) || surface <= 0) {
        throw new Error("La superficie du périmètre est invalide.");
      }

      setPerimetre(geojsonPolygones);
      setSuperficie(surface);
    } catch (error) {
      setFichier(null);
      setPerimetre(null);
      setSuperficie(null);

      alert("Erreur lors de la lecture du fichier : " + error.message);
      e.target.value = "";
    }
  };

  // Modifier les champs du formulaire
  const modifier = (e) => {
    const { name, value } = e.target;

    setFormulaire((ancien) => ({
      ...ancien,
      [name]: value,
      ...(name === "region"
        ? { departement: "", commune: "" }
        : {}),
      ...(name === "departement" ? { commune: "" } : {}),
    }));
  };

  // Réinitialiser le formulaire après enregistrement
  const reinitialiserFormulaire = () => {
    setFormulaire({ ...formulaireInitial });
    setFichier(null);
    setPerimetre(null);
    setSuperficie(null);
    setSuperficieManuelle("");

    const inputFichier = document.querySelector(
      'input[type="file"]'
    );

    if (inputFichier) inputFichier.value = "";
  };

  // Enregistrer la carrière et ses informations d'autorisation
  const enregistrer = (e) => {
    e.preventDefault();

    const nomSociete = formulaire.societe.trim();

    if (!nomSociete) {
      alert("Veuillez renseigner la société exploitante.");
      return;
    }

    if (
      formulaire.dateDelivrance &&
      formulaire.dateExpiration &&
      formulaire.dateExpiration < formulaire.dateDelivrance
    ) {
      alert(
        "La date d'expiration ne peut pas être antérieure à la date de délivrance."
      );
      return;
    }

    const superficieFinale = superficieManuelle.trim()
      ? superficieManuelle.trim()
      : superficie !== null
        ? formaterSuperficie(superficie)
        : "";

    const nouvelleCarriere = {
      id: Date.now(),

      // Informations de la carrière
      nom: formulaire.nom.trim(),
      societe: nomSociete,
      substance: formulaire.substance,

      // Informations de la société
      responsable: formulaire.responsable.trim(),
      telephone: formulaire.telephone.trim(),
      adresse: formulaire.adresse.trim(),

      // Informations de l'autorisation
      referenceAutorisation: formulaire.referenceAutorisation.trim(),
      dateDelivrance: formulaire.dateDelivrance,
      dateExpiration: formulaire.dateExpiration,

      // Localisation
      region: formulaire.region,
      departement: formulaire.departement,
      commune: formulaire.commune,
      zoneUTM: formulaire.zone,
      est: formulaire.est,
      nord: formulaire.nord,
      coordonneesGeographiques,

      // Superficie et périmètre
      superficie: superficieFinale,
      fichierPerimetre: fichier ? fichier.name : "",
      perimetre,

      dateEnregistrement: new Date().toISOString(),
    };

    try {
      const anciennesCarrieres = JSON.parse(
        localStorage.getItem("carrieres") || "[]"
      );

      const nouvellesCarrieres = [
        ...anciennesCarrieres,
        nouvelleCarriere,
      ];

      localStorage.setItem(
        "carrieres",
        JSON.stringify(nouvellesCarrieres)
      );

      window.dispatchEvent(new Event("carrieres-updated"));

      alert(
        `La carrière « ${nouvelleCarriere.nom} » a été enregistrée avec succès. Les informations de la société et de son autorisation ont également été enregistrées.`
      );

      reinitialiserFormulaire();
    } catch (error) {
      alert(
        "Impossible d'enregistrer la carrière. Le stockage du navigateur est peut-être plein. " +
        error.message
      );
    }
  };

  if (erreur) {
    return <p>Erreur : {erreur}</p>;
  }

  if (!donnees) {
    return <p>Chargement des régions, départements et communes...</p>;
  }

  return (
    <div className="carriere-page">
      <div className="carriere-entete">
        <div>
          <h2>Enregistrer une carrière</h2>
          <p>
            Ajouter les informations, l'autorisation et la localisation du site.
          </p>
        </div>
      </div>

      <form onSubmit={enregistrer}>
        {/* 1. Informations générales */}
        <section className="carriere-section">
          <h3>1. Informations générales</h3>

          <div className="carriere-grille">
            <label>
              Nom de la carrière *
              <input
                name="nom"
                value={formulaire.nom}
                onChange={modifier}
                required
              />
            </label>

            <label>
              Société exploitante *
              <input
                name="societe"
                value={formulaire.societe}
                onChange={modifier}
                required
                placeholder="Nom exact de l'entreprise"
              />
            </label>

            <label>
              Substance exploitée
              <select
                name="substance"
                value={formulaire.substance}
                onChange={modifier}
              >
                <option value="">Choisir une substance</option>
                <option value="Sable">Sable</option>
                <option value="Basalte">Basalte</option>
                <option value="Calcaire">Calcaire</option>
                <option value="Grès">Grès</option>
                <option value="Argile">Argile</option>
                <option value="Autre">Autre</option>
              </select>
            </label>
          </div>
        </section>

        {/* 2. Informations sur la société */}
        <section className="carriere-section">
          <h3>2. Informations sur la société</h3>

          <div className="carriere-grille">
            <label>
              Nom du responsable
              <input
                name="responsable"
                value={formulaire.responsable}
                onChange={modifier}
                placeholder="Nom et prénom"
              />
            </label>

            <label>
              Téléphone
              <input
                type="tel"
                name="telephone"
                value={formulaire.telephone}
                onChange={modifier}
                placeholder="Téléphone de la société"
              />
            </label>

            <label>
              Adresse / Localité
              <input
                name="adresse"
                value={formulaire.adresse}
                onChange={modifier}
                placeholder="Adresse ou localité de la société"
              />
            </label>
          </div>
        </section>

        {/* 3. Autorisation */}
        <section className="carriere-section">
          <h3>3. Références de l'autorisation</h3>

          <div className="carriere-grille">
            <label>
              Référence de l'autorisation *
              <input
                name="referenceAutorisation"
                value={formulaire.referenceAutorisation}
                onChange={modifier}
                required
                placeholder="Numéro ou référence de l'autorisation"
              />
            </label>

            <label>
              Date de délivrance
              <input
                type="date"
                name="dateDelivrance"
                value={formulaire.dateDelivrance}
                onChange={modifier}
              />
            </label>

            <label>
              Date d'expiration
              <input
                type="date"
                name="dateExpiration"
                value={formulaire.dateExpiration}
                onChange={modifier}
                min={formulaire.dateDelivrance || undefined}
              />
            </label>
          </div>
        </section>

        {/* 4. Localisation administrative */}
        <section className="carriere-section">
          <h3>4. Localisation administrative</h3>

          <div className="carriere-grille">
            <label>
              Région *
              <select
                name="region"
                value={formulaire.region}
                onChange={modifier}
                required
              >
                <option value="">Choisir une région</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Département *
              <select
                name="departement"
                value={formulaire.departement}
                onChange={modifier}
                disabled={!formulaire.region}
                required
              >
                <option value="">Choisir un département</option>
                {departements.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Commune *
              <select
                name="commune"
                value={formulaire.commune}
                onChange={modifier}
                disabled={!formulaire.departement}
                required
              >
                <option value="">Choisir une commune</option>
                {communes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* 5. Coordonnées UTM */}
        <section className="carriere-section">
          <h3>5. Coordonnées UTM</h3>

          <p className="carriere-aide">
            Système de référence : WGS 84
          </p>

          <div className="carriere-grille">
            <label>
              Zone UTM
              <select
                name="zone"
                value={formulaire.zone}
                onChange={modifier}
              >
                <option value="28">28N</option>
                <option value="29">29N</option>
              </select>
            </label>

            <label>
              Est (Easting) en mètres
              <input
                type="number"
                name="est"
                value={formulaire.est}
                onChange={modifier}
                placeholder="Ex : 500000"
              />
            </label>

            <label>
              Nord (Northing) en mètres
              <input
                type="number"
                name="nord"
                value={formulaire.nord}
                onChange={modifier}
                placeholder="Ex : 1600000"
              />
            </label>
          </div>

          {coordonneesGeographiques && (
            <div
              style={{
                marginTop: "18px",
                padding: "15px",
                background: "#ecfdf5",
                borderRadius: "8px",
                border: "1px solid #bbf7d0",
              }}
            >
              <strong style={{ color: "#166534" }}>
                Position géographique calculée
              </strong>

              <p>
                Latitude : {coordonneesGeographiques.latitude}
              </p>

              <p>
                Longitude : {coordonneesGeographiques.longitude}
              </p>
            </div>
          )}
        </section>

        {/* 6. Périmètre du site */}
        <section className="carriere-section">
          <h3>6. Périmètre du site</h3>

          <p className="carriere-aide">
            Importer le fichier contenant les limites complètes de la carrière.
          </p>

          <div className="carriere-grille">
            <label>
              Superficie de la carrière
              <input
                type="text"
                value={superficieManuelle}
                onChange={(e) =>
                  setSuperficieManuelle(e.target.value)
                }
                placeholder="Ex : 5 ha 45 a 34 ca"
              />
            </label>
          </div>

          <label className="carriere-fichier">
            <span>Choisir un fichier KMZ, KML ou GeoJSON</span>

            <input
              type="file"
              accept=".kmz,.kml,.geojson,.json"
              onChange={lirePerimetre}
            />
          </label>

          {fichier && (
            <p className="carriere-fichier-nom">
              Fichier choisi : {fichier.name}
            </p>
          )}

          {perimetre && (
            <div
              style={{
                marginTop: "15px",
                padding: "15px",
                background: "#ecfdf5",
                border: "1px solid #bbf7d0",
                borderRadius: "8px",
              }}
            >
              <strong style={{ color: "#166534" }}>
                Périmètre importé avec succès
              </strong>

              {!superficieManuelle.trim() && superficie !== null && (
                <p className="carriere-fichier-nom">
                  Superficie calculée automatiquement :{" "}
                  <strong>{formaterSuperficie(superficie)}</strong>
                </p>
              )}
            </div>
          )}

          {superficieManuelle.trim() !== "" && (
            <p className="carriere-fichier-nom">
              Superficie saisie : <strong>{superficieManuelle}</strong>
            </p>
          )}
        </section>

        {/* Boutons */}
        <div className="carriere-actions">
          <button
            type="button"
            className="carriere-annuler"
            onClick={reinitialiserFormulaire}
          >
            Réinitialiser
          </button>

          <button
            type="submit"
            className="carriere-enregistrer"
          >
            Enregistrer la carrière
          </button>
        </div>
      </form>
    </div>
  );
}
