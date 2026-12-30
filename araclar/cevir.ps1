# OpenStreetMap ve yükseklik verisini oyunun okuduğu veri.js dosyasına çevirir.
param([string]$Kaynak, [string]$Hedef)
Add-Type -ReferencedAssemblies System.Web.Extensions, System.Drawing -TypeDefinition @'
using System; using System.IO; using System.Text; using System.Linq; using System.Collections.Generic; using System.Drawing;
using System.Web.Script.Serialization;
using D = System.Collections.Generic.Dictionary<string, object>;
public static class Cevir {
  const double La0=40.86, Lo0=32.47, La1=41.23, Lo1=32.76;
  static double KX = 111320*Math.Cos(41.045*Math.PI/180), KY = 111050;
  static double[] P(double la,double lo){ return new[]{(lo-Lo0)*KX,(La1-la)*KY}; }
  static double Sayi(object o){ return Convert.ToDouble(o); }
  static string T(D e,string k){ object t; if(!e.TryGetValue("tags",out t)) return ""; object v; return ((D)t).TryGetValue(k,out v)?v.ToString():""; }
  static List<D> Oku(string f){
    if(!File.Exists(f)) return new List<D>();
    var s=File.ReadAllText(f,Encoding.UTF8); if(!s.TrimStart().StartsWith("{")) return new List<D>();
    var j=new JavaScriptSerializer{MaxJsonLength=int.MaxValue,RecursionLimit=200};
    return ((System.Collections.IEnumerable)j.Deserialize<D>(s)["elements"]).Cast<D>().ToList(); }
  static List<double[]> G(object g){ var r=new List<double[]>(); foreach(var o in (System.Collections.IEnumerable)g){ var d=o as D; if(d!=null) r.Add(P(Sayi(d["lat"]),Sayi(d["lon"]))); } return r; }
  static double U(double[] p,double[] a,double[] b){ double dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l==0?0:Math.Max(0,Math.Min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)); return Math.Sqrt(Math.Pow(p[0]-a[0]-t*dx,2)+Math.Pow(p[1]-a[1]-t*dy,2)); }
  static List<double[]> Sade(List<double[]> p,double e){ if(p.Count<3) return p; double m=0; int k=0; for(int i=1;i<p.Count-1;i++){ var d=U(p[i],p[0],p[p.Count-1]); if(d>m){m=d;k=i;} }
    if(m<=e) return new List<double[]>{p[0],p[p.Count-1]}; var a=Sade(p.GetRange(0,k+1),e); a.RemoveAt(a.Count-1); a.AddRange(Sade(p.GetRange(k,p.Count-k),e)); return a; }
  static string Yaz(List<double[]> p,double e){ return "["+string.Join(",",Sade(p,e).Select(q=>Math.Round(q[0])+","+Math.Round(q[1])))+"]"; }
  static string S(string s){ return new JavaScriptSerializer().Serialize(s); }
  static double Hiz(string h){ return h.StartsWith("trunk")?1:h.StartsWith("primary")?1.05:h.StartsWith("secondary")?1.1:1.2; }
  static Dictionary<long,double[]> yer=new Dictionary<long,double[]>();
  static Dictionary<long,List<KeyValuePair<long,double>>> ag=new Dictionary<long,List<KeyValuePair<long,double>>>();
  static double Ara(double[] a,double[] b){ return Math.Sqrt(Math.Pow(a[0]-b[0],2)+Math.Pow(a[1]-b[1],2)); }
  static long Yakin(double[] p,HashSet<long> k){ return k.OrderBy(i=>Ara(yer[i],p)).First(); }
  static List<double[]> Rota(long a,long b){
    var u=new Dictionary<long,double>{{a,0}}; var o=new Dictionary<long,long>(); var q=new SortedSet<Tuple<double,long>>{Tuple.Create(0.0,a)};
    while(q.Count>0){ var c=q.Min; q.Remove(c); if(c.Item2==b) break; foreach(var n in ag[c.Item2]){ double y=c.Item1+n.Value,e; if(!u.TryGetValue(n.Key,out e)||y<e){ if(u.ContainsKey(n.Key)) q.Remove(Tuple.Create(e,n.Key)); u[n.Key]=y;o[n.Key]=c.Item2;q.Add(Tuple.Create(y,n.Key)); } } }
    var r=new List<double[]>(); if(!u.ContainsKey(b)) return r; for(long i=b;;i=o[i]){ r.Add(yer[i]); if(i==a) break; } r.Reverse(); return r; }
  static double Boy(List<double[]> p){ double s=0; for(int i=1;i<p.Count;i++) s+=Ara(p[i-1],p[i]); return s; }
  public static string Calis(string k,string hedef){
    var rapor=new StringBuilder(); var o=new StringBuilder("// Harita verisi: © OpenStreetMap katkıcıları (ODbL). Yükseklik: AWS Terrain Tiles.\n// araclar/cevir.ps1 tarafından üretildi. Birim metre; x doğuya, y güneye artar.\nglobalThis.VERI={");
    double W=(Lo1-Lo0)*KX,H=(La1-La0)*KY; o.AppendFormat("w:{0},h:{1},\n",Math.Round(W),Math.Round(H));
    var yol=new List<string>(); var ray=new List<string>();
    foreach(var e in Oku(k+"/yol.json")){ var g=G(e["geometry"]); if(g.Count<2) continue; var h=T(e,"highway");
      if(h==""){ if(T(e,"service")=="" && T(e,"tunnel")=="") ray.Add(Yaz(g,3)); continue; }
      int t=h.StartsWith("trunk")?0:h.StartsWith("primary")?1:h.StartsWith("secondary")?2:h=="tertiary"?3:4; if(h.EndsWith("_link")) t=2;
      yol.Add("["+t+","+S(T(e,"name")!=""?T(e,"name"):T(e,"ref"))+","+(T(e,"bridge")!=""?1:0)+","+Yaz(g,3)+"]");
      var n=g.Select(p=>(long)Math.Round(p[0]*10)*10000000L+(long)Math.Round(p[1]*10)).ToList(); // ortak kavşaklar aynı koordinatı taşır
      for(int i=0;i<n.Count&&i<g.Count;i++){ yer[n[i]]=g[i]; if(!ag.ContainsKey(n[i])) ag[n[i]]=new List<KeyValuePair<long,double>>(); }
      for(int i=1;i<n.Count&&i<g.Count;i++){ double d=Ara(g[i-1],g[i])*Hiz(h); ag[n[i-1]].Add(new KeyValuePair<long,double>(n[i],d)); ag[n[i]].Add(new KeyValuePair<long,double>(n[i-1],d)); } }
    o.Append("yol:[\n"+string.Join(",\n",yol)+"],\nray:["+string.Join(",\n",ray)+"],\n");
    var su=new List<string>(); var gol=new List<string>(); var koy=new List<string>(); var nok=new List<string>(); double[] kb=null,es=null,dg=null;
    foreach(var e in Oku(k+"/su.json")){ var ad=T(e,"name");
      if(T(e,"waterway")!="") su.Add("["+(T(e,"waterway")=="river"?0:1)+","+S(ad)+","+Yaz(G(e["geometry"]),3)+"]");
      else if(T(e,"natural")=="water"){ if(e.ContainsKey("geometry")) gol.Add(Yaz(G(e["geometry"]),4)); }
      else if(e.ContainsKey("lat")){ var p=P(Sayi(e["lat"]),Sayi(e["lon"])); var pl=T(e,"place"); string xy=Math.Round(p[0])+","+Math.Round(p[1]);
        if(pl!=""&&ad!=""){ koy.Add("["+(pl=="city"?0:pl=="town"?1:2)+","+S(ad)+","+xy+"]"); if(pl=="city")kb=p; if(ad=="Eskipazar")es=p; if(ad.StartsWith("Do")&&ad.EndsWith("lac\u0131k"))dg=p; }
        else if(T(e,"natural")=="peak") nok.Add("[\"tepe\","+S(ad)+","+xy+"]");
        else if(T(e,"historic")!="") nok.Add("[\"antik\","+S(ad)+","+xy+"]");
        else if(T(e,"amenity")=="drinking_water") nok.Add("[\"cesme\","+S(ad)+","+xy+"]");
        else if(T(e,"amenity")=="fuel") nok.Add("[\"petrol\","+S(ad)+","+xy+"]"); } }
    o.Append("su:["+string.Join(",\n",su)+"],\ngol:["+string.Join(",",gol)+"],\nkoy:["+string.Join(",",koy)+"],\nnokta:["+string.Join(",",nok)+"],\n");
    var orman=new List<string>(); foreach(var f in new[]{"orman1.json","orman2.json"}) foreach(var e in Oku(k+"/"+f)){
      if(e.ContainsKey("geometry")) orman.Add("["+Yaz(G(e["geometry"]),12)+"]");
      else if(e.ContainsKey("members")){ var parca=new List<List<double[]>>(); foreach(D m in (System.Collections.IEnumerable)e["members"]) if(m.ContainsKey("geometry")){ var g=G(m["geometry"]); if(g.Count>1) parca.Add(g); }
        var halka=new List<string>(); while(parca.Count>0){ var h=parca[0]; parca.RemoveAt(0); bool d=true; while(d&&Ara(h[0],h[h.Count-1])>1){ d=false; for(int i=0;i<parca.Count;i++){ var q=parca[i]; var s=h[h.Count-1]; if(Ara(q[0],s)<1){h.AddRange(q.Skip(1));}else if(Ara(q[q.Count-1],s)<1){q.Reverse();h.AddRange(q.Skip(1));}else continue; parca.RemoveAt(i);d=true;break; } } if(h.Count>3) halka.Add(Yaz(h,12)); }
        if(halka.Count>0) orman.Add("["+string.Join(",",halka)+"]"); } }
    var mah=new List<string>(); foreach(var e in Oku(k+"/yer.json")) if(e.ContainsKey("geometry")){ var l=T(e,"landuse"); mah.Add("["+(l=="residential"?0:l=="industrial"?1:2)+","+Yaz(G(e["geometry"]),8)+"]"); }
    o.Append("orman:["+string.Join(",\n",orman)+"],\nalan:["+string.Join(",\n",mah)+"],\n");
    // en büyük bağlı yol ağı içinde rota
    var kume=new HashSet<long>(); foreach(var b in ag.Keys){ if(kume.Contains(b)) continue; var z=new HashSet<long>{b}; var st=new Stack<long>(); st.Push(b); while(st.Count>0) foreach(var n in ag[st.Pop()]) if(z.Add(n.Key)) st.Push(n.Key); if(z.Count>kume.Count) kume=z; if(kume.Count>ag.Count/2) break; }
    long a1=Yakin(kb,kume),e1=Yakin(es,kume),d1=Yakin(dg,kume);
    var r1=Rota(a1,e1); var r2=Rota(e1,d1); var r3=Rota(a1,d1);
    rapor.AppendFormat("ag {0}/{1}; dogrudan {2:0.0} km; Eskipazar uzerinden {3:0.0}+{4:0.0} km; dogrudan rotanin Eskipazar merkezine en yakini {5:0} m; koyun yola uzakligi {6:0} m\n",kume.Count,ag.Count,Boy(r3)/1000,Boy(r1)/1000,Boy(r2)/1000,r3.Min(p=>Ara(p,es)),Ara(yer[d1],dg));
    r1.AddRange(r2.Skip(1)); r1.Add(dg); o.Append("rota:"+Yaz(r1,2)+",\n");
    const int N=2048,X0=1208,Y0=766; var bmp=new Bitmap[3,3]; for(int x=0;x<3;x++)for(int y=0;y<3;y++) bmp[x,y]=new Bitmap(k+"/t_"+(X0+x)+"_"+(Y0+y)+".png");
    Func<int,int,double> px=(x,y)=>{ x=Math.Max(0,Math.Min(767,x));y=Math.Max(0,Math.Min(767,y)); var c=bmp[x/256,y/256].GetPixel(x%256,y%256); return c.R*256+c.G+c.B/256.0-32768; };
    int gw=(int)(W/100)+2,gh=(int)(H/100)+2; var by=new byte[gw*gh*2]; double mn=9e9,mx=-9e9; Func<double,double,double> yuk=(x,y)=>{ double lo=Lo0+x/KX,la=(La1-y/KY)*Math.PI/180; double u=((lo+180)/360*N-X0)*256-.5,v=((1-Math.Log(Math.Tan(la)+1/Math.Cos(la))/Math.PI)/2*N-Y0)*256-.5; int i=(int)Math.Floor(u),j=(int)Math.Floor(v); double f=u-i,g=v-j; return (px(i,j)*(1-f)+px(i+1,j)*f)*(1-g)+(px(i,j+1)*(1-f)+px(i+1,j+1)*f)*g; };
    for(int j=0;j<gh;j++)for(int i=0;i<gw;i++){ double z=yuk(i*100,j*100); mn=Math.Min(mn,z);mx=Math.Max(mx,z); int q=(int)Math.Round(z*8); by[(j*gw+i)*2]=(byte)(q&255); by[(j*gw+i)*2+1]=(byte)(q>>8); }
    o.AppendFormat("yuk:{{w:{0},h:{1},v:\"{2}\"}}}};\n",gw,gh,Convert.ToBase64String(by));
    rapor.AppendFormat("yukseklik {0:0}-{1:0}; Karabuk {2:0}, Eskipazar {3:0}, Doglacik {4:0}; yol {5} su {6} koy {7} orman {8} alan {9}\n",mn,mx,yuk(kb[0],kb[1]),yuk(es[0],es[1]),yuk(dg[0],dg[1]),yol.Count,su.Count,koy.Count,orman.Count,mah.Count);
    foreach(var x in koy.Concat(nok)) rapor.Append(x+" ");
    File.WriteAllText(hedef,o.ToString(),new UTF8Encoding(false)); return rapor.ToString(); }
}
'@
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
[Cevir]::Calis($Kaynak, $Hedef)
"boyut $((Get-Item $Hedef).Length)"
