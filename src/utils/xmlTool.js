import { XMLParser, XMLBuilder } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text"
});

export const xmlToJson = (xmlData) => {
  return parser.parse(xmlData);
};

export const jsonToXml = (obj) => {
  return builder.build({ prestashop: obj });
};

// Configuration pour supporter les attributs comme id="1"
const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  format: true
});

export const jsToPrestaXml = (resourceName, data) => {
  const obj = {
    prestashop: {
      // Ajout manuel de l'attribut xmlns pour l'API
      "@_xmlns:xlink": "http://www.w3.org/1999/xlink",
      [resourceName]: data
    }
  };
  return '<?xml version="1.0" encoding="UTF-8"?>' + builder.build(obj);
};

export const getText = (field) => {
  if (!field) return '';
  
  // 1. Si c'est un champ multilingue (name, description)
  if (field.language) {
    const lg = field.language;
    const value = Array.isArray(lg) ? (lg[0]?.['#text'] || lg[0]) : (lg?.['#text'] || lg);
    // Si la valeur trouvée est encore un objet (ex: {}), on renvoie vide
    return (typeof value === 'object') ? '' : String(value || '').trim();
  }

  // 2. Si c'est un champ simple (nb_products_recursive)
  const simpleValue = field['#text'] !== undefined ? field['#text'] : field;
  return (typeof simpleValue === 'object') ? '' : String(simpleValue || '').trim();
};