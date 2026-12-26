// Dünya koordinatlarında bölgesel indeks ve sahne yaşam döngüsü.
// Uzak sabit parçalar sahne ağacından çıkar; yakınlaştıkça geri takılır.
export class BolgeIz { constructor(adim=250){this.adim=adim;this.hucre=new Map();} ekle(x,z,deger){const k=Math.floor(x/this.adim)+','+Math.floor(z/this.adim);let l=this.hucre.get(k);if(!l)this.hucre.set(k,l=[]);l.push(deger);} *yakin(x,z,r){const h=this.adim;for(let i=Math.floor((x-r)/h);i<=Math.floor((x+r)/h);i++)for(let j=Math.floor((z-r)/h);j<=Math.floor((z+r)/h);j++){const l=this.hucre.get(i+','+j);if(l)yield* l;}} }

export class BolgeSahnesi {
  constructor(kok,haric=[]){
    this.iz=new BolgeIz(250);this.aktif=new Set();this.sayi=0;this.genis=0;this.enR=0;this.son=null;this.menzil=2600;
    const engel=new Set(haric);kok.updateMatrixWorld(true);const ayir=[];
    kok.traverse(m=>{
      if(!m.isMesh||!m.parent||!m.visible)return;
      for(let o=m;o&&o!==kok;o=o.parent)if(engel.has(o))return;
      const g=m.geometry;if(!g)return;if(!g.boundingSphere)g.computeBoundingSphere();
      if(m.isInstancedMesh&&!m.boundingSphere&&m.count>0)m.computeBoundingSphere();
      const b=m.isInstancedMesh?m.boundingSphere:g.boundingSphere;
      if(!b)return;const w=b.clone().applyMatrix4(m.matrixWorld);
      if(!Number.isFinite(w.radius)||w.radius>700){this.genis++;return;}
      const r=g.boundingSphere.radius,uzak=m.userData.uzak||(m.isInstancedMesh?(r<0.9?110:r<3?220:800):Infinity);
      if(m.userData.uzak||m.isInstancedMesh&&r<3)m.layers.set(1);
      const kayit={m,ebeveyn:m.parent,x:w.center.x,z:w.center.z,r:w.radius,uzak,golge:m.castShadow};
      this.enR=Math.max(this.enR,kayit.r);this.iz.ekle(kayit.x,kayit.z,kayit);ayir.push(kayit);this.sayi++;
    });
    // Önce listeyi çıkar; traverse sırasında sahne ağacını değiştirme.
    for(const k of ayir)k.ebeveyn.remove(k.m);
  }
  kalite(ad){this.menzil={dusuk:1200,orta:1900,yuksek:2600}[ad]||2600;this.son=null;}
  izle(p){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
    if(this.son&&Math.hypot(this.son.x-p.x,this.son.z-p.z)<15)return;
    this.son={x:p.x,z:p.z};const yeni=new Set();
    // Sadece çevredeki hücrelere bak. Ayrılma tamponu sınırda titremeyi engeller.
    for(const k of this.iz.yakin(p.x,p.z,this.menzil+this.enR+80)){
      const d=Math.hypot(p.x-k.x,p.z-k.z)-k.r;
      const uzak=Math.min(k.uzak,this.menzil);
      if(d>uzak+(this.aktif.has(k)?80:35))continue;
      yeni.add(k);if(!this.aktif.has(k))k.ebeveyn.add(k.m);
      k.m.castShadow=k.golge&&d<300;
    }
    for(const k of this.aktif)if(!yeni.has(k))k.ebeveyn.remove(k.m);
    this.aktif=yeni;
  }
  get durum(){return {aktif:this.aktif.size,pasif:this.sayi-this.aktif.size,genis:this.genis,hucre:this.iz.hucre.size};}
}
