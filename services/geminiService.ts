
import { GoogleGenAI } from "@google/genai";
import { Project, CompanyInfo } from "../types";

let aiInstance: GoogleGenAI | null = null;

const getAI = () => {
  if (!aiInstance) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API_KEY is not defined in the environment.");
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
};

// Helper pour obtenir les libellés de taxes par province pour l'IA
const getTaxLabels = (provinceCode: string, lang: 'fr' | 'en') => {
    const isEn = lang === 'en';
    switch (provinceCode) {
        case 'ON': case 'NB': case 'NS': case 'PE': case 'NL':
            return isEn ? "HST" : "TVH";
        case 'QC':
            return isEn ? "GST and QST" : "TPS et TVQ";
        case 'BC': case 'MB': case 'SK':
            return isEn ? "GST and PST" : "TPS et TVP";
        case 'AB': case 'YT': case 'NT': case 'NU':
            return isEn ? "GST" : "TPS";
        default:
            return isEn ? "GST and QST" : "TPS et TVQ";
    }
};

// --- UTILITAIRES POUR CALCUL RAPIDE (SANS IA) ---

// Formule de Haversine pour la distance à vol d'oiseau
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; // Rayon de la terre en km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(1 - a), Math.sqrt(1 - a));
  return R * c;
};

const deg2rad = (deg: number) => deg * (Math.PI / 180);

// Géocodage via OpenStreetMap
const getCoordinates = async (address: string): Promise<{lat: string, lon: string} | null> => {
    try {
        const cleanAddress = address.replace(/#/g, ''); 
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cleanAddress)}&limit=1`, {
            headers: { 'User-Agent': 'GATT-Project-Manager/1.0' }
        });
        
        if (!response.ok) return null;
        
        const data = await response.json();
        if (data && data.length > 0) {
            return { lat: data[0].lat, lon: data[0].lon };
        }
        return null;
    } catch (error) {
        console.warn("Erreur géocodage OSM:", error);
        return null;
    }
};

export const geminiService = {
  async determineZoneFromLocation(origin: string, destination: string): Promise<{ zone: 'Catégorie A' | 'Catégorie B' | 'Catégorie C', distance: number, explanation: string }> {
    try {
        const [coordOrigin, coordDest] = await Promise.all([
            getCoordinates(origin),
            getCoordinates(destination)
        ]);

        if (coordOrigin && coordDest) {
            const rawDistance = calculateDistance(
                parseFloat(coordOrigin.lat), parseFloat(coordOrigin.lon),
                parseFloat(coordDest.lat), parseFloat(coordDest.lon)
            );
            const estimatedDistance = Math.round(rawDistance * 1.3);
            
            let zone: 'Catégorie A' | 'Catégorie B' | 'Catégorie C' = 'Catégorie A';
            if (estimatedDistance >= 50 && estimatedDistance <= 100) zone = 'Catégorie B';
            if (estimatedDistance > 100) zone = 'Catégorie C';

            return { zone, distance: estimatedDistance, explanation: "Estimation GPS (Rapide)" };
        }
    } catch (e) {
        console.warn("Échec du calcul rapide GPS, bascule sur IA...", e);
    }

    const prompt = `
      Calculate the approximate driving distance in kilometers between these two addresses:
      Origin: "${origin}"
      Destination: "${destination}"
      Return ONLY a JSON object: {"distance": number, "zone": "Catégorie A" | "Catégorie B" | "Catégorie C", "explanation": "string"}
    `;

    try {
      const response = await getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });
      return JSON.parse(response.text || '{}');
    } catch (error) {
      return { zone: 'Catégorie A', distance: 0, explanation: "Calcul échoué" };
    }
  },

  async generateContract(project: Project, companyInfo: CompanyInfo): Promise<string> {
    const totalSelling = project.tasks.reduce((acc, t) => acc + (t.sellingPrice * t.quantity), 0);
    const discount = totalSelling * ((project.discountPercentage || 0) / 100);
    const totalWithDiscount = totalSelling - discount;
    const lang = project.clientLanguage || 'fr';
    const taxLabel = getTaxLabels(project.taxProvince || 'QC', lang);
    
    let scopeOfWork = project.description || project.tasks.map(t => `- ${(lang === 'en' && t.titleEn) ? t.titleEn : t.title} (${t.quantity} ${t.unit})`).join('\n');
    
    let prompt = '';

    if (lang === 'en') {
        prompt = `Write a professional construction services contract for "${companyInfo.name}".
        Project Province: ${project.taxProvince || 'QC'}.
        Tax notation to use: "${taxLabel}".

        Structure:
        1. HEADER: Company details (${companyInfo.name}, RBQ ${companyInfo.rbq}, etc.)
        2. TITLE: SERVICE CONTRACT – ${project.name}
        3. PARTIES: ${companyInfo.name} vs ${project.clientName}
        4. OBJECT: ${scopeOfWork}
        5. AMOUNT: $${totalWithDiscount.toLocaleString()} plus applicable taxes (${taxLabel}).
        6. TERMS: 25% signature, 45% mid-project, 30% completion.
        7. WARRANTY: 1-year labor.`;
    } else {
        prompt = `Rédige un contrat de construction professionnel pour "${companyInfo.name}".
        Province du projet: ${project.taxProvince || 'QC'}.
        Libellé des taxes à utiliser: "${taxLabel}".

        Structure:
        1. EN-TÊTE: Coordonnées (${companyInfo.name}, RBQ ${companyInfo.rbq}, etc.)
        2. TITRE: CONTRAT DE SERVICES – ${project.name}
        3. PARTIES: ${companyInfo.name} (Entrepreneur) et ${project.clientName} (Client)
        4. OBJET DU CONTRAT: ${scopeOfWork}
        5. MONTANT: ${totalWithDiscount.toLocaleString()} $ plus taxes applicables (${taxLabel}).
        6. PAIEMENT: 25% signature, 45% mi-projet, 30% fin des travaux.
        7. GARANTIE: Main-d'œuvre 1 an.`;
    }

    const response = await getAI().models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    
    return response.text ?? "Erreur génération.";
  },

  async generateProjectSummary(project: Project, companyInfo: CompanyInfo): Promise<string> {
    const lang = project.clientLanguage || 'fr';
    let worksDescription = project.description || project.tasks.map(t => (lang === 'en' && t.titleEn) ? t.titleEn : t.title).join(', ');

    const prompt = lang === 'en' 
      ? `Write a final delivery report for ${companyInfo.name} regarding project "${project.name}" for ${project.clientName}. Province: ${project.taxProvince}. Description: ${worksDescription}.`
      : `Rédige un rapport de livraison final pour ${companyInfo.name} concernant le projet "${project.name}" pour ${project.clientName}. Province: ${project.taxProvince}. Description: ${worksDescription}.`;

    const response = await getAI().models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    
    return response.text ?? "Erreur génération.";
  }
};
