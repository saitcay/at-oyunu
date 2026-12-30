# Gerçek bina izlerini ve simge yapıları oyunun okuduğu bina.js dosyasına çevirir.
param([string]$Kaynak, [string]$Hedef)
Add-Type -ReferencedAssemblies System.Web.Extensions -TypeDefinition @"
using System; using System.IO; using System.Text; using System.Linq; using System.Collections.Generic; using System.Web.Script.Serialization; using System.Text.RegularExpressions;
using D = System.Collections.Generic.Dictionary<string, object>;
public static class BinaCevir {
  static double KX = 111320*Math.Cos(41.045*Math.PI/180), KY = 111050;
  static string T(D e,string k){ object t,v; return e.TryGetValue("tags",out t)&&((D)t).TryGetValue(k,out v)?v.ToString():""; }
  static List<D> Oku(string f){ var j=new JavaScriptSerializer{MaxJsonLength=int.MaxValue,RecursionLimit=200}; return ((System.Collections.IEnumerable)j.Deserialize<D>(File.ReadAllText(f,Encoding.UTF8))["elements"]).Cast<D>().ToList(); }
  static double[] P(D d){ return new[]{(Convert.ToDouble(d["lon"])-32.47)*KX,(41.23-Convert.ToDouble(d["lat"]))*KY}; }
  static List<double[]> G(D e){ if(e.ContainsKey("geometry")) return ((System.Collections.IEnumerable)e["geometry"]).Cast<D>().Select(P).ToList(); if(e.ContainsKey("lat")) return new List<double[]>{P(e)};
    return ((System.Collections.IEnumerable)e["members"]).Cast<D>().Where(m=>m.ContainsKey("geometry")&&(string)m["role"]!="inner").SelectMany(m=>((System.Collections.IEnumerable)m["geometry"]).Cast<D>().Select(P)).ToList(); }
  static double Alan(List<double[]> p){ double s=0; for(int i=0;i<p.Count;i++){ var a=p[i]; var b=p[(i+1)%p.Count]; s+=a[0]*b[1]-b[0]*a[1]; } return s/2; }
  static string S(string s){ return new JavaScriptSerializer().Serialize(s); }
  static string Orta(List<double[]> p){ return Math.Round((p.Min(q=>q[0])+p.Max(q=>q[0]))/2)+","+Math.Round((p.Min(q=>q[1])+p.Max(q=>q[1]))/2); }
  public static string Calis(string k,string hedef){
    var o=new List<string>(); var sim=new Dictionary<string,string>(); var kulup=new Regex("Valili|Otogar|stasyonu|Rekt|Fak.ltesi|Hasta|Belediyesi|H.k.met|A[vV][mM]$|.zmen|Emniyet|Lisesi$|Cami|Sosyal Ya|Enstit|Halk K|TED Karab.k Koleji .zel");
    foreach(var e in Oku(k+"/bina.json")){ if((string)e["type"]=="relation") continue; var p=G(e); if(p.Count<4) continue; p.RemoveAt(p.Count-1);
      for(int i=p.Count-1;i>=0&&p.Count>4;i--){ var a=p[(i+p.Count-1)%p.Count]; var b=p[(i+1)%p.Count]; double l=Math.Sqrt(Math.Pow(b[0]-a[0],2)+Math.Pow(b[1]-a[1],2)); if(l<.1||Math.Abs((p[i][0]-a[0])*(b[1]-a[1])-(p[i][1]-a[1])*(b[0]-a[0]))/l<.45) p.RemoveAt(i); }
      double al=Alan(p); if(al<0){ p.Reverse(); al=-al; } if(al<14) continue; string b1=T(e,"building"),am=T(e,"amenity"),ad=T(e,"name"); int kat=0; int.TryParse(T(e,"building:levels"),out kat);
      int t=b1=="mosque"||am=="place_of_worship"||Regex.IsMatch(ad,"[Cc]ami")?2:b1=="stadium"?5:Regex.IsMatch(b1,"school|univ|dorm|hosp|train|hotel|kinder|civic|college|prison")||am!=""||ad.Contains("Valili")?3:Regex.IsMatch(b1,"industrial|greenhouse|barn|garage|roof")?4:b1=="apartments"?1:b1=="house"||al<150?0:1;
      var s=new StringBuilder("["+t+","+kat); double x=0,y=0; foreach(var q in p){ double X=Math.Round(q[0]*10),Y=Math.Round(q[1]*10); s.Append(","+(X-x)+","+(Y-y)); x=X;y=Y; } o.Add(s+"]");
      if(ad!=""&&kulup.IsMatch(ad)&&!sim.ContainsKey(ad)) sim[ad]="["+t+","+S(ad)+","+Orta(p)+"]"; }
    foreach(var e in Oku(k+"/simge.json")){ var ad=T(e,"name"); var p=G(e); if(p.Count==0) continue; if(T(e,"man_made")!="") sim["#"+sim.Count]="[9,"+S(T(e,"tower:type"))+","+Orta(p)+"]"; if(ad==""||sim.ContainsKey(ad)) continue; int t=T(e,"leisure")=="stadium"?5:ad=="Kardemir"?6:T(e,"leisure")=="park"&&ad.Contains("Meydan")?7:T(e,"railway")=="station"?8:-1; if(t>=0) sim[ad]="["+t+","+S(t==8?ad+" istasyonu":ad)+","+Orta(p)+"]"; if(ad=="Kardemir") o.Insert(0,"KP"+string.Join(",",p.Select(q=>Math.Round(q[0])+","+Math.Round(q[1])))); }
    var kp=o[0].StartsWith("KP")?o[0].Substring(2):""; if(kp!="") o.RemoveAt(0);
    File.WriteAllText(hedef,"// Bina izleri: \u00a9 OpenStreetMap katk\u0131c\u0131lar\u0131 (ODbL). araclar/bina.ps1 \u00fcretti.\n// bina: [t\u00fcr, kat, ilk nokta, sonraki noktalara farklar] desimetre; simge: [t\u00fcr, ad, x, y] metre\nglobalThis.BINA={kardemir:["+kp+"],\nsimge:["+string.Join(",\n",sim.Values)+"],\nbina:[\n"+string.Join(",\n",o)+"]};\n",new UTF8Encoding(false));
    return o.Count+" bina\n"+string.Join("\n",sim.Values); }
}
"@
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
[BinaCevir]::Calis($Kaynak, $Hedef)
"boyut $((Get-Item $Hedef).Length)"