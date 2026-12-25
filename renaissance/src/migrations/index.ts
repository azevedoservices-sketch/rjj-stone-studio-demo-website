import * as migration_20261224_164648_inicio from './20261224_164648_inicio';
import * as migration_20261224_214637_colagem from './20261224_214637_colagem';
import * as migration_20261224_235328_ofertas from './20261224_235328_ofertas';
import * as migration_20261225_024105_apple_pay from './20261225_024105_apple_pay';

export const migrations = [
  {
    up: migration_20261224_164648_inicio.up,
    down: migration_20261224_164648_inicio.down,
    name: '20261224_164648_inicio',
  },
  {
    up: migration_20261224_214637_colagem.up,
    down: migration_20261224_214637_colagem.down,
    name: '20261224_214637_colagem',
  },
  {
    up: migration_20261224_235328_ofertas.up,
    down: migration_20261224_235328_ofertas.down,
    name: '20261224_235328_ofertas',
  },
  {
    up: migration_20261225_024105_apple_pay.up,
    down: migration_20261225_024105_apple_pay.down,
    name: '20261225_024105_apple_pay'
  },
];
