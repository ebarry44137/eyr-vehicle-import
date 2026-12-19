export const stages = [
  ['RECEIVED_USA','En yarda'], ['LOADED_IN_CONTAINER','Cargado'],
  ['DEPARTED_USA','Exportado'], ['ARRIVED_GUATEMALA','Arribo GT'], ['EMPTIED','Vaciado']
];

export function noticeText(stage, name, vehicle) {
  const model = [vehicle.model_year,vehicle.vehicle_make,vehicle.vehicle_model].filter(Boolean).join(' ');
  const description = (model || 'vehículo')+' (VIN '+vehicle.vin+')';
  const messages = {
    RECEIVED_USA:'Recibimos tu '+description+' en '+(vehicle.yard_name || 'nuestra yarda de USA')+'.',
    LOADED_IN_CONTAINER:'Tu '+description+' ya fue cargado en el contenedor. Te avisaremos cuando salga hacia Guatemala.',
    DEPARTED_USA: [
      'Tu '+description+' ya salió de Estados Unidos rumbo a Guatemala. Te avisaremos cuando llegue el buque.',
      'Para preparar la importación en Guatemala, ¿nos puedes compartir estos datos y documentos de la persona que recibirá el vehículo en Guatemala?\n\n• Nombre completo, tal como aparece en el DPI.\n• Fotos legibles de ambos lados del DPI.\n• NIT.\n• Dirección fiscal completa, con municipio y departamento.\n• Número de celular.',
      '¡Gracias por tu apoyo!'
    ].join('\n\n'),
    ARRIVED_GUATEMALA: [
      'Tu '+description+' está arribando al puerto de Santo Tomás de Castilla. 🚢',
      'Te mantendremos al tanto del siguiente paso. Cuando el vehículo sea descargado del contenedor, te avisaremos por aquí.',
      '¡Gracias por tu apoyo!'
    ].join('\n\n'),
    EMPTIED: [
      `🚢🚗 Nos alegra contarte que tu ${description} ya fue vaciado en Santo Tomás de Castilla.`,
      'A partir de la fecha de vaciado, tienes 5 días libres de almacenaje en el puerto para gestionar el despacho. Pasado ese plazo, el puerto cobra almacenaje por cada día adicional que el vehículo permanezca allí.',
      '📋 Ahora vamos a preparar el despacho de tu vehículo. Para iniciar la gestión aduanal, ¿nos ayudas con el depósito del monto que aparece en la cotización que te enviamos?',
      '📲 Cuando lo hagas, puedes enviarnos el comprobante por aquí. Si necesitas que te reenviemos la cotización o tienes alguna duda, con gusto te ayudamos. ¡Gracias por confiar en nosotros! 🤝'
    ].join('\n\n')
  };
  return '¡Hola'+(name?', '+name:'')+'! ¡Dios te bendiga! 👷🏽‍♂️\n\n'+messages[stage]+'\n\nEyR Solutions · Agencia Aduanal';
}
