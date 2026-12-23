import type { Accuracy } from 'js-ephemeris-lite/accuracy';
import type { EphemerisVector3 } from 'js-ephemeris-lite/ephemeris';

export type Asteroid =
  | 'ceres' | 'pallas' | 'juno' | 'vesta' | 'eros' | 'lilith_1181'
  | 'chiron' | 'pholus' | 'nessus';

export declare const ASTEROID: Readonly<{
  CERES: 'ceres';
  PALLAS: 'pallas';
  JUNO: 'juno';
  VESTA: 'vesta';
  EROS: 'eros';
  LILITH_1181: 'lilith_1181';
  CHIRON: 'chiron';
  PHOLUS: 'pholus';
  NESSUS: 'nessus';
}>;

/** Geometric heliocentric position in fixed mean-J2000 ecliptic axes, in AU. */
export declare function asteroidHeliocentricPosition(
  body: Asteroid,
  jdTT: number,
): EphemerisVector3;

/** Geometric geocentric position in fixed mean-J2000 ecliptic axes, in AU. */
export declare function asteroidGeocentricPosition(
  body: Asteroid,
  jdTT: number,
  accuracy?: Accuracy,
): EphemerisVector3;

export declare const ASTEROID_MODEL_INFO: Readonly<{
  bodies: readonly Asteroid[];
  intervalYears: readonly [-3000, 3000];
  frame: 'J2000 mean/dynamical ecliptic and equinox';
  center: 'Sun';
  unit: 'AU';
  model: string;
  continuity: 'quintic boundary correction';
  positionErrorBudgetKm: Readonly<Record<Asteroid, number>>;
}>;

/** JD(TT) to fixed mean-J2000 ecliptic coordinates in AU. */
type Heliocentric = (jdTT: number) => EphemerisVector3;
/** Accuracy selects the Earth model only. */
type Geocentric = (jdTT: number, accuracy?: Accuracy) => EphemerisVector3;

export declare const ceresHeliocentricPosition: Heliocentric;
export declare const ceresGeocentricPosition: Geocentric;
export declare const pallasHeliocentricPosition: Heliocentric;
export declare const pallasGeocentricPosition: Geocentric;
export declare const junoHeliocentricPosition: Heliocentric;
export declare const junoGeocentricPosition: Geocentric;
export declare const vestaHeliocentricPosition: Heliocentric;
export declare const vestaGeocentricPosition: Geocentric;
export declare const erosHeliocentricPosition: Heliocentric;
export declare const erosGeocentricPosition: Geocentric;
export declare const lilith1181HeliocentricPosition: Heliocentric;
export declare const lilith1181GeocentricPosition: Geocentric;
export declare const chironHeliocentricPosition: Heliocentric;
export declare const chironGeocentricPosition: Geocentric;
export declare const pholusHeliocentricPosition: Heliocentric;
export declare const pholusGeocentricPosition: Geocentric;
export declare const nessusHeliocentricPosition: Heliocentric;
export declare const nessusGeocentricPosition: Geocentric;
