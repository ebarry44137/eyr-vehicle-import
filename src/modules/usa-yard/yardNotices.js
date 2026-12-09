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
      'Para ir preparando la gestión, ¿nos puedes compartir el nombre completo, NIT, dirección fiscal (con municipio y departamento) y número de celular de la persona que recibirá el vehículo en Guatemala?',
      '¡Gracias por tu apoyo!'
    ].join('\n\n'),
    ARRIVED_GUATEMALA: [
      'Tu '+description+' está arribando al puerto de Santo Tomás de Castilla. 🚢',
      'Para preparar la documentación, ¿nos puedes enviar fotos legibles de ambos lados del DPI de quien recibirá el vehículo en Guatemala? Si todavía tienes pendiente enviarnos algún dato del destinatario, nos lo puedes compartir por aquí.',
      '¡Gracias por tu apoyo!'
    ].join('\n\n'),
    EMPTIED: [
      `🚢🚗 Nos alegra contarte que tu ${description} ya fue vaciado en Santo Tomás de Castilla.`,
      '📋 Ahora vamos a preparar el despacho de tu vehículo. Para iniciar la gestión aduanal, ¿nos ayudas con el depósito del monto que aparece en la cotización que te enviamos?',
      '📲 Cuando lo hagas, puedes enviarnos el comprobante por aquí. Si necesitas que te reenviemos la cotización o tienes alguna duda, con gusto te ayudamos. ¡Gracias por confiar en nosotros! 🤝'
    ].join('\n\n')
  };
  return '¡Hola'+(name?', '+name:'')+'! ¡Dios te bendiga! 👷🏽‍♂️\n\n'+messages[stage]+'\n\nEyR Solutions · Agencia Aduanal';
}
