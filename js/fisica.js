// Mundo físico (cannon-es): gravedad real, fricción y rebote moderados.
import * as CANNON from 'cannon-es';

export class Fisica {
  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    this.world.solver.iterations = 12;
    this.matPieza = new CANNON.Material('pieza');
    this.matEstatico = new CANNON.Material('estatico');
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.matPieza, this.matEstatico, { friction: 0.45, restitution: 0.15 }));
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.matPieza, this.matPieza, { friction: 0.35, restitution: 0.1 }));
    this.enlaces = []; // [{mesh, body}]
    this.acumulado = 0;
  }

  caja(ancho, alto, fondo, x, y, z) {
    const body = new CANNON.Body({ mass: 0, material: this.matEstatico,
      shape: new CANNON.Box(new CANNON.Vec3(ancho / 2, alto / 2, fondo / 2)), position: new CANNON.Vec3(x, y, z) });
    this.world.addBody(body);
    return body;
  }

  suelo() {
    const body = new CANNON.Body({ mass: 0, material: this.matEstatico, shape: new CANNON.Plane() });
    body.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(body);
  }

  enlazar(mesh, body) { this.enlaces.push({ mesh, body }); }

  paso(dt) {
    this.world.step(1 / 90, Math.min(dt, 0.1), 6);
    for (const { mesh, body } of this.enlaces) {
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
    }
  }
}
export { CANNON };
