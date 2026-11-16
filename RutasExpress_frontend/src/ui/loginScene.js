
export const TIMING = {
  up: 1.6, // fondo / entrada de la moto
  stop: 1.1, // stop fondo / moto acelera
  notiDelay: 0.4, // espera noti
  notiIn: 0.55, // entra noti
  notiHold: 3.0,
  notiOut: 0.55,
  rest: 1.6,
};

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const outCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);

export function buildTimeline({ vw, motoW }) {
  const T = TIMING;
  const L = Math.max(vw * 2, 1800); // distancia fondo
  const V = Math.min(Math.max(vw * 0.2, 240), 420); 

  const drive = (L - (V * T.up) / 2 - (V * T.stop) / 2) / V;
  const tStop = T.up + drive;
  const tBrakeEnd = tStop + T.stop;

  const uStart = -motoW * 0.6;
  const uDrive = vw * 0.28;
  const uCenter = vw * 0.5;
  const uEnd = vw + motoW * 0.6;

  const brakeGain = (V * T.stop) / 2;
  const tExitEnd = tBrakeEnd + Math.max(0, (uEnd - uDrive - brakeGain) / V);
  const tCenter = tBrakeEnd + Math.max(0, (uCenter - uDrive - brakeGain) / V);
  const tNoti = tExitEnd + T.notiDelay;
  const tNotiHide = tNoti + T.notiIn + T.notiHold;
  const length = tNotiHide + T.notiOut + T.rest;

  function world(t) {
    if (t < T.up) return (V * t * t) / (2 * T.up);
    if (t < tStop) return (V * T.up) / 2 + V * (t - T.up);
    const k = Math.min(t - tStop, T.stop);
    return (V * T.up) / 2 + V * drive + V * (k - (k * k) / (2 * T.stop));
  }

  function moto(t) {
    if (t < T.up) return uStart + (uDrive - uStart) * outCubic(t / T.up);
    if (t < tStop) return uDrive;
    if (t < tBrakeEnd) {
      const k = t - tStop;
      return uDrive + (V * k * k) / (2 * T.stop);
    }
    return Math.min(uEnd, uDrive + brakeGain + V * (t - tBrakeEnd));
  }

  return {
    L,
    V,
    length,
    marks: { tStop, tBrakeEnd, tCenter, tExitEnd, tNoti, tNotiHide },
    at(t) {
      return {
        s: world(t),
        u: moto(t),
        noti: t >= tNoti && t < tNotiHide,
      };
    },
  };
}
