# Karabük ilinin tamamını (OpenStreetMap + yükseklik) oyunun okuduğu veri.js ve bina.js dosyalarına çevirir.
param([string]$Kaynak, [string]$Eski, [string]$Hedef)
Add-Type -ReferencedAssemblies System.Web.Extensions, System.Drawing, System.Core -TypeDefinition @'
using System; using System.IO; using System.Text; using System.Linq; using System.Collections.Generic; using System.Drawing; using System.Web.Script.Serialization; using System.Text.RegularExpressions;
using D = System.Collections.Generic.Dictionary<string, object>; using N2 = System.Collections.Generic.List<double[]>;
public static class Il {
  const double La0=40.79, Lo0=32.08, La1=41.60, Lo1=33.17; static double KX=111320*Math.Cos(41.045*Math.PI/180), KY=111050;
  static double[] P(double la,double lo){ return new[]{Math.Round((lo-Lo0)*KX,1),Math.Round((La1-la)*KY,1)}; }
  static double[] P(D d){ return P(Convert.ToDouble(d["lat"]),Convert.ToDouble(d["lon"])); }
  static string T(D e,string k){ object t,v; return e.TryGetValue("tags",out t)&&((D)t).TryGetValue(k,out v)?v.ToString():""; }
  static List<D> Oku(string f){ if(!File.Exists(f)) return new List<D>(); var j=new JavaScriptSerializer{MaxJsonLength=int.MaxValue,RecursionLimit=200}; return ((System.Collections.IEnumerable)j.Deserialize<D>(File.ReadAllText(f,Encoding.UTF8))["elements"]).Cast<D>().ToList(); }
  static N2 G(object g){ return ((System.Collections.IEnumerable)g).Cast<object>().OfType<D>().Select(P).ToList(); }
  static N2 Hep(D e){ if(e.ContainsKey("geometry")) return G(e["geometry"]); if(e.ContainsKey("lat")) return new N2{P(e)}; if(e.ContainsKey("center")) return new N2{P((D)e["center"])}; if(!e.ContainsKey("members")) return new N2(); return ((System.Collections.IEnumerable)e["members"]).Cast<D>().Where(m=>m.ContainsKey("geometry")).SelectMany(m=>G(m["geometry"])).ToList(); }
  static double Ara(double[] a,double[] b){ return Math.Sqrt((a[0]-b[0])*(a[0]-b[0])+(a[1]-b[1])*(a[1]-b[1])); }
  static double U(double[] p,double[] a,double[] b){ double dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l==0?0:Math.Max(0,Math.Min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)); return Ara(p,new[]{a[0]+t*dx,a[1]+t*dy}); }
  static N2 Sade(N2 p,double e){ if(p.Count<3) return p; double m=0; int k=0; for(int i=1;i<p.Count-1;i++){ var d=U(p[i],p[0],p[p.Count-1]); if(d>m){m=d;k=i;} }
    if(m<=e) return Ara(p[0],p[p.Count-1])<.01&&p.Count>3?new N2{p[0],p[p.Count/2],p[p.Count-1]}:new N2{p[0],p[p.Count-1]}; var a=Sade(p.GetRange(0,k+1),e); a.RemoveAt(a.Count-1); a.AddRange(Sade(p.GetRange(k,p.Count-k),e)); return a; }
  static string Dz(N2 p){ return "["+string.Join(",",p.Select(q=>Math.Round(q[0])+","+Math.Round(q[1])))+"]"; }
  static string Yaz(N2 p,double e){ return Dz(Sade(p,e)); }
  static string S(string s){ return new JavaScriptSerializer().Serialize(s); }
  static bool Ic(N2 p,double x,double y){ bool i=false; for(int a=0,b=p.Count-1;a<p.Count;b=a++) if(p[a][1]>y!=p[b][1]>y&&x<(p[b][0]-p[a][0])*(y-p[a][1])/(p[b][1]-p[a][1])+p[a][0]) i=!i; return i; }
  static List<N2> Halka(D e){ var L=((System.Collections.IEnumerable)e["members"]).Cast<D>().Where(m=>m.ContainsKey("geometry")).Select(m=>G(m["geometry"])).Where(g=>g.Count>1).ToList(); var r=new List<N2>();
    while(L.Count>0){ var h=L[0]; L.RemoveAt(0); bool d=true; while(d&&Ara(h[0],h[h.Count-1])>1){ d=false; for(int i=0;i<L.Count;i++){ var q=L[i]; var s=h[h.Count-1]; if(Ara(q[0],s)<1) h.AddRange(q.Skip(1)); else if(Ara(q[q.Count-1],s)<1){ q.Reverse(); h.AddRange(q.Skip(1)); } else continue; L.RemoveAt(i); d=true; break; } } if(h.Count>3) r.Add(h); } return r; }
  static long A(double[] p){ return (long)Math.Round(p[0])*1000000L+(long)Math.Round(p[1]); }
  class Yol { public int t; public string ad; public bool kop; public N2 g; }
  public static string Calis(string k,string eski,string hedef){
    var rapor=new StringBuilder(); double W=(Lo1-Lo0)*KX,H=(La1-La0)*KY;
    var ilce=Oku(k+"/ilce.json").Select(e=>new{ad=T(e,"name").Replace("Karab\u00fck Merkez","Merkez"),h=Halka(e)}).ToList();
    Func<double[],string> Ilce=p=>{ foreach(var i in ilce) if(i.h.Any(h=>Ic(h,p[0],p[1]))) return i.ad; return ""; };
    // yerleşimler
    var yer=Oku(k+"/yer.json").Where(e=>T(e,"name")!="").Select(e=>new{ad=T(e,"name"),t=T(e,"place"),p=P(e)}).Select(e=>new{e.ad,e.t,e.p,il=Ilce(e.p)}).ToList();
    var koy=yer.Where(e=>Regex.IsMatch(e.t,"^(city|town|village|hamlet)")).ToList(); var mah=yer.Where(e=>Regex.IsMatch(e.t,"^(suburb|neigh)")).ToList();
    var merkez=koy.Where(e=>e.t=="city"||e.t=="town").Select(e=>new{e.p,r=e.t=="city"?4500.0:e.ad=="Safranbolu"?2800:1500}).ToList(); Func<double[],bool> Kent=p=>merkez.Any(m=>Ara(m.p,p)<m.r);
    // yollar
    var yol=new List<Yol>(); foreach(var e in Oku(k+"/yol.json")){ if(!e.ContainsKey("geometry")) continue; var g=G(e["geometry"]); if(g.Count<2) continue; var h=T(e,"highway"); if(T(e,"tunnel")=="yes"&&false) continue; bool sert=Regex.IsMatch(T(e,"surface"),"asph|pav|concr|sett|cobb");
      int t=h.StartsWith("trunk")?0:h.StartsWith("primary")?1:h.StartsWith("secondary")?2:h.StartsWith("tertiary")?3:h=="track"?5:sert||Kent(g[g.Count/2])?4:5; if(h.EndsWith("_link")) t=2;
      yol.Add(new Yol{t=t,ad=T(e,"name")!=""?T(e,"name"):T(e,"ref"),kop=T(e,"bridge")!="",g=g}); }
    var say=new Dictionary<long,int>(); foreach(var y in yol) for(int i=0;i<y.g.Count;i++){ var a=A(y.g[i]); int n; say.TryGetValue(a,out n); say[a]=n+1; }
    // en büyük bağlı ağ
    var bag=new Dictionary<long,long>(); Func<long,long> Kok=null; Kok=a=>{ while(bag[a]!=a){ bag[a]=bag[bag[a]]; a=bag[a]; } return a; };
    foreach(var y in yol) for(int i=0;i<y.g.Count;i++){ var a=A(y.g[i]); if(!bag.ContainsKey(a)) bag[a]=a; if(i>0){ var r1=Kok(a); var r2=Kok(A(y.g[i-1])); if(r1!=r2) bag[r1]=r2; } }
    var ana=bag.Keys.ToList().GroupBy(Kok).OrderByDescending(g=>g.Count()).First().Key; rapor.AppendFormat("ag: {0}/{1} dugum ana parcada\n",bag.Keys.ToList().Count(a=>Kok(a)==ana),bag.Count);
    var nok=new Dictionary<int,List<double[]>>(); foreach(var y in yol) foreach(var q in y.g) if(Kok(A(q))==ana){ int c=(int)(q[0]/500)*1000+(int)(q[1]/500); if(!nok.ContainsKey(c)) nok[c]=new List<double[]>(); nok[c].Add(q); }
    Func<double[],double[]> Yakin=p=>{ for(int r=1;r<30;r+=2){ double[] b=null; double e=1e9; int cx=(int)(p[0]/500),cy=(int)(p[1]/500); for(int i=cx-r;i<=cx+r;i++)for(int j=cy-r;j<=cy+r;j++) if(nok.ContainsKey(i*1000+j)) foreach(var q in nok[i*1000+j]){ double d=Ara(p,q); if(d<e){e=d;b=q;} } if(e<r*500) return b; } return null; };
    var patika=new List<Yol>(); var kopuk=new List<string>(); var ayni=new HashSet<string>(yer.GroupBy(e=>e.ad).Where(g=>g.Count()>1).Select(g=>g.Key)); var gor=new HashSet<string>();
    Func<string,int,string,double[],string> YerYaz=(ad,t,il,p)=>{ var n=Yakin(p); if(n==null) return null; double d=Ara(n,p); if(d>1500){ kopuk.Add(ad+"("+Math.Round(d)+")"); return null; } if(d>25&&t>1){ patika.Add(new Yol{t=5,ad="",g=new N2{n,p}}); say[A(p)]=9; }
      say[A(n)]=9; var u=d>25&&t>1?p:n; var s=ayni.Contains(ad)&&t>1&&il!=""?ad+" ("+il+")":ad; if(!gor.Add(s)){ int z=2; while(!gor.Add(s+" "+z)) z++; s=s+" "+z; } return "["+t+","+S(s)+","+Math.Round(p[0])+","+Math.Round(p[1])+","+S(il)+","+Math.Round(u[0])+","+Math.Round(u[1])+"]"; };
    var koyS=koy.OrderBy(e=>e.t=="city"?0:e.t=="town"?1:2).Select(e=>YerYaz(e.ad,e.t=="city"?0:e.t=="town"?1:2,e.il,e.p)).Where(s=>s!=null).ToList(); var mahS=mah.Select(e=>YerYaz(e.ad,3,e.il,e.p)).Where(s=>s!=null).ToList(); yol.AddRange(patika);
    rapor.Append("koy "+koyS.Count+" mah "+mahS.Count+" patika "+patika.Count+" bagsiz: "+string.Join(", ",kopuk)+"\n");
    var yolS=new List<string>(); int nk=0; foreach(var y in yol){ var g=new N2{y.g[0]}; int b=0; for(int i=1;i<y.g.Count;i++) if(i==y.g.Count-1||say[A(y.g[i])]>1){ g.AddRange(Sade(y.g.GetRange(b,i-b+1),y.t<3?3:4).Skip(1)); b=i; } nk+=g.Count; yolS.Add("["+y.t+","+S(y.ad)+","+(y.kop?1:0)+","+Dz(g)+"]"); }
    var o=new StringBuilder("// Harita verisi: \u00a9 OpenStreetMap katk\u0131c\u0131lar\u0131 (ODbL). Y\u00fckseklik: AWS Terrain Tiles.\n// araclar/il.ps1 taraf\u0131ndan \u00fcretildi. Birim metre; x do\u011fuya, y g\u00fcneye artar. koy: [t\u00fcr, ad, x, y, il\u00e7e, yolun x'i, y'si]\nglobalThis.VERI={");
    o.AppendFormat("w:{0},h:{1},\n",Math.Round(W),Math.Round(H)); o.Append("yol:[\n"+string.Join(",\n",yolS)+"],\n");
    var su=new List<string>(); var gol=new List<string>(); var ray=new List<string>(); var nkt=new List<string>(); var sim=new Dictionary<string,string>(); var anit=new List<string>(); Action<int,string,double[]> Sim=(t,ad,p)=>{ if(!sim.ContainsKey(ad)) sim[ad]="["+t+","+S(ad)+","+Math.Round(p[0])+","+Math.Round(p[1])+"]"; };
    Func<N2,double[]> Orta=p=>new[]{(p.Min(q=>q[0])+p.Max(q=>q[0]))/2,(p.Min(q=>q[1])+p.Max(q=>q[1]))/2};
    foreach(var e in Oku(k+"/su.json")){ var ad=T(e,"name"); var p=Hep(e); if(p.Count==0) continue; string w=T(e,"waterway"),h=T(e,"historic");
      if(w!=""&&p.Count>1){ if(T(e,"tunnel")=="") su.Add("["+(w=="river"?0:1)+","+S(ad)+","+Yaz(p,3)+"]"); } else if(T(e,"natural")=="water"&&p.Count>3) gol.Add(Yaz(p,4)); else if(T(e,"railway")=="rail"){ if(T(e,"service")==""&&T(e,"tunnel")=="") ray.Add(Yaz(p,3)); }
      else if(T(e,"natural")=="peak") nkt.Add("[\"tepe\","+S(ad)+","+Dz(p).Trim('[',']')+"]"); else if(ad=="Hadrianopolis") nkt.Add("[\"antik\","+S(ad)+","+Dz(new N2{Orta(p)}).Trim('[',']')+"]");
      else if(h=="aqueduct"){ Sim(7,ad,Orta(p)); anit.Add("[\"kemer\","+Dz(p).Trim('[',']')+"]"); } else if(T(e,"railway")=="station"&&ad!="") Sim(8,ad+" istasyonu",Orta(p)); else if(T(e,"leisure")=="stadium"&&ad!="") Sim(5,ad,Orta(p)); else if(T(e,"man_made")=="chimney"||T(e,"tower:type")!="") {} }
    var tr=new Dictionary<string,string>{{"Church of Hadrianopolis","Hadrianopolis Kilisesi"},{"Roman baths of Hadrianopolis","Hadrianopolis Hamam\u0131"},{"Roman villa of Hadrianopolis","Hadrianopolis Villas\u0131"},{"Kristall Terrasse","Kristal Teras"},{"Kaymakamlar Muze","Kaymakamlar Evi"},{"Cinci Hamami","Cinci Hamam\u0131"},{"Tayfun Talipoglu Bam Teli Muzesi","Bam Teli M\u00fczesi"},{"Bulak \u015felalesi","Bulak \u015eelalesi"}};
    foreach(var e in Oku(k+"/nokta.json")){ var ad=T(e,"name"); var p=Hep(e); if(p.Count==0) continue; var q=Orta(p); if(q[1]>H||q[0]>W) continue; if(Regex.IsMatch(T(e,"amenity"),"water|fountain")){ nkt.Add("[\"cesme\",\"\","+Math.Round(q[0])+","+Math.Round(q[1])+"]"); continue; } if(ad==""||Regex.IsMatch(ad,"Otoyol|Deresi|Kaisers|^Bulak$|simge|konaklar|^Hadrianopolis$|Yaban")) continue; if(tr.ContainsKey(ad)) ad=tr[ad]; Sim(3,ad=="Saat Kulesi"?"Safranbolu Saat Kulesi":ad,q); if(ad=="Saat Kulesi") anit.Add("[\"safsaat\","+Math.Round(q[0])+","+Math.Round(q[1])+"]"); if(ad=="Eskipazar Belediyesi") anit.Add("[\"esksaat\","+Math.Round(q[0])+","+Math.Round(q[1])+"]"); }
    // binalar
    var iz=new Dictionary<int,List<Tuple<double[],double[],double>>>(); foreach(var y in yol) for(int i=1;i<y.g.Count;i++){ var a=y.g[i-1]; var b=y.g[i]; for(int cx=(int)((Math.Min(a[0],b[0])-60)/100);cx<=(Math.Max(a[0],b[0])+60)/100;cx++) for(int cy=(int)((Math.Min(a[1],b[1])-60)/100);cy<=(Math.Max(a[1],b[1])+60)/100;cy++){ int c=cx*1000+cy; if(!iz.ContainsKey(c)) iz[c]=new List<Tuple<double[],double[],double>>(); iz[c].Add(Tuple.Create(a,b,y.t<3?5.5:y.t==3?4.5:3.4)); } }
    var bn=new List<string>(); int atla=0; var un=new Regex("Valili|Otogar|stasyonu|Rekt|Fak.ltesi|Hasta|Belediyesi|H.k.met|A[vV][mM]$|.zmen|Emniyet|Lisesi$|Cami|Sosyal Ya|Enstit|Halk K|TED Karab.k Koleji .zel|M.zesi|Kaymakaml.k");
    foreach(var e in Oku(k+"/bina.json")){ if(!e.ContainsKey("geometry")) continue; var p=G(e["geometry"]); if(p.Count<4) continue; p.RemoveAt(p.Count-1);
      for(int i=p.Count-1;i>=0&&p.Count>4;i--){ var a=p[(i+p.Count-1)%p.Count]; var b=p[(i+1)%p.Count]; double l=Ara(a,b); if(l<.1||Math.Abs((p[i][0]-a[0])*(b[1]-a[1])-(p[i][1]-a[1])*(b[0]-a[0]))/l<.45) p.RemoveAt(i); }
      double al=0; for(int i=0;i<p.Count;i++){ var a=p[i]; var b=p[(i+1)%p.Count]; al+=a[0]*b[1]-b[0]*a[1]; } al/=2; if(al<0){ p.Reverse(); al=-al; } if(al<14) continue;
      string b1=T(e,"building"),am=T(e,"amenity"),ad=T(e,"name"); int kat=0; int.TryParse(T(e,"building:levels"),out kat);
      int t=b1=="mosque"||am=="place_of_worship"||Regex.IsMatch(ad,"[Cc]ami")?2:b1=="stadium"?5:Regex.IsMatch(b1,"school|univ|dorm|hosp|train|hotel|kinder|civic|college|prison")||am!=""||ad.Contains("Valili")?3:Regex.IsMatch(b1,"industrial|greenhouse|barn|garage|roof")?4:b1=="apartments"?1:b1=="house"||al<150?0:1;
      var m=Orta(p); if(ad!=""&&un.IsMatch(ad)) Sim(t,ad,m); double R=p.Max(q=>Ara(q,m)); bool yolda=false; List<Tuple<double[],double[],double>> L; for(int cx=(int)((m[0]-R)/100);cx<=(m[0]+R)/100&&!yolda;cx++) for(int cy=(int)((m[1]-R)/100);cy<=(m[1]+R)/100&&!yolda;cy++) if(iz.TryGetValue(cx*1000+cy,out L)) foreach(var s in L){ if(U(m,s.Item1,s.Item2)>R+6) continue; double l=Ara(s.Item1,s.Item2); int n=(int)(l/3)+1; for(int i=0;i<=n&&!yolda;i++){ var q=new[]{s.Item1[0]+(s.Item2[0]-s.Item1[0])*i/n,s.Item1[1]+(s.Item2[1]-s.Item1[1])*i/n}; if(Ara(q,m)>R+6) continue; if(Ic(p,q[0],q[1])) yolda=true; else for(int z=0;z<p.Count;z++) if(U(q,p[z],p[(z+1)%p.Count])<s.Item3){ yolda=true; break; } } if(yolda) break; }
      if(yolda){ atla++; if(t!=2) continue; }
      var sb=new StringBuilder("["+t+","+kat); double x=0,yy=0; foreach(var q in p){ double X=Math.Round(q[0]*10),Y=Math.Round(q[1]*10); sb.Append(","+(X-x)+","+(Y-yy)); x=X;yy=Y; } bn.Add(sb+"]"); }
    var kp=""; foreach(var e in Oku(eski+"/simge.json")){ var ad=T(e,"name"); var p=Hep(e); if(p.Count==0) continue; if(T(e,"man_made")!="") sim["#"+sim.Count]="[9,"+S(T(e,"tower:type")!=""?T(e,"tower:type"):T(e,"man_made"))+","+Dz(new N2{Orta(p)}).Trim('[',']')+"]"; if(ad=="Kardemir"){ kp=Dz(p); Sim(6,ad,Orta(p)); } if(T(e,"leisure")=="park"&&ad.Contains("Meydan")) Sim(7,ad,Orta(p)); }
    rapor.Append("bina "+bn.Count+" yolda kalan "+atla+"\n"+string.Join(" ",sim.Values)+"\n"+string.Join(" ",anit)+"\n");
    var orman=new List<string>(); var alan=new List<string>(); foreach(var e in Oku(k+"/alan.json")){ var l=T(e,"landuse"); if(!e.ContainsKey("geometry")) continue; var g=G(e["geometry"]); if(l=="forest"||T(e,"natural")=="wood") orman.Add("["+Yaz(g,12)+"]"); else alan.Add("["+(l=="residential"?0:l=="industrial"?1:2)+","+Yaz(g,8)+"]"); }
    foreach(var e in Oku(k+"/orman.json")){ if(!e.ContainsKey("members")) continue; var h=Halka(e); if(h.Count>0) orman.Add("["+string.Join(",",h.Select(q=>Yaz(q,15)))+"]"); }
    o.Append("ray:["+string.Join(",\n",ray)+"],\nsu:["+string.Join(",\n",su)+"],\ngol:["+string.Join(",\n",gol)+"],\nkoy:["+string.Join(",\n",koyS)+"],\nmah:["+string.Join(",\n",mahS)+"],\nnokta:["+string.Join(",",nkt)+"],\nilce:["+string.Join(",\n",ilce.Select(i=>"["+S(i.ad)+","+string.Join(",",i.h.Select(h=>Yaz(h,60)))+"]"))+"],\norman:["+string.Join(",\n",orman)+"],\nalan:["+string.Join(",\n",alan)+"],\n");
    const int N=2048,X0=1206,Y0=763,KN=7; var ph=new double[KN*256,KN*256]; for(int a=0;a<KN;a++)for(int b=0;b<KN;b++) using(var bm=new Bitmap(k+"/t_"+(X0+a)+"_"+(Y0+b)+".png")) for(int i=0;i<256;i++)for(int j=0;j<256;j++){ var c=bm.GetPixel(i,j); ph[a*256+i,b*256+j]=c.R*256+c.G+c.B/256.0-32768; }
    Func<int,int,double> px=(x,y)=>ph[Math.Max(0,Math.Min(KN*256-1,x)),Math.Max(0,Math.Min(KN*256-1,y))];
    int gw=(int)(W/100)+2,gh=(int)(H/100)+2; var by=new byte[gw*gh*2]; double mn=9e9,mx=-9e9;
    for(int j=0;j<gh;j++)for(int i=0;i<gw;i++){ double lo=Lo0+i*100/KX,la=(La1-j*100/KY)*Math.PI/180,u=((lo+180)/360*N-X0)*256-.5,v=((1-Math.Log(Math.Tan(la)+1/Math.Cos(la))/Math.PI)/2*N-Y0)*256-.5; int m=(int)Math.Floor(u),n=(int)Math.Floor(v); double f=u-m,g=v-n,z=(px(m,n)*(1-f)+px(m+1,n)*f)*(1-g)+(px(m,n+1)*(1-f)+px(m+1,n+1)*f)*g; mn=Math.Min(mn,z);mx=Math.Max(mx,z); int q=(int)Math.Round(Math.Max(0,z)*8); by[(j*gw+i)*2]=(byte)(q&255); by[(j*gw+i)*2+1]=(byte)(q>>8); }
    o.AppendFormat("yuk:{{w:{0},h:{1},v:\"{2}\"}}}};\n",gw,gh,Convert.ToBase64String(by)); File.WriteAllText(hedef+"/veri.js",o.ToString(),new UTF8Encoding(false));
    File.WriteAllText(hedef+"/bina.js","// Bina izleri: \u00a9 OpenStreetMap katk\u0131c\u0131lar\u0131 (ODbL). araclar/il.ps1 \u00fcretti.\n// bina: [t\u00fcr, kat, ilk nokta, sonraki noktalara farklar] desimetre; simge: [t\u00fcr, ad, x, y] metre\nglobalThis.BINA={kardemir:"+kp+",\nanit:["+string.Join(",",anit)+"],\nsimge:["+string.Join(",\n",sim.Values)+"],\nbina:[\n"+string.Join(",\n",bn)+"]};\n",new UTF8Encoding(false));
    rapor.AppendFormat("yukseklik {0:0}-{1:0}, w {2:0} h {3:0}, yol {4} nokta {5}, su {6} gol {7} orman {8} alan {9}; Doglacik: {10}",mn,mx,W,H,yolS.Count,nk,su.Count,gol.Count,orman.Count,alan.Count,string.Join(" ",koyS.Where(s=>s.Contains("lac\u0131k")))); return rapor.ToString(); }
}
'@
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
try { [Il]::Calis($Kaynak, $Eski, $Hedef) } catch { $_.Exception.InnerException.ToString(); exit 1 }
Get-Item "$Hedef\veri.js", "$Hedef\bina.js" | ForEach-Object { "$($_.Name) $($_.Length)" }