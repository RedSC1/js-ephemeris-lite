#include "taiyin/body_id.h"
#include "taiyin/runtime/runtime.h"
#include "taiyin/astrology/houses.h"
#include "taiyin/astrology/sidereal.h"
#include "taiyin/astrology/lunar_points.h"
#include "taiyin/runtime/native_context.h"
#include "taiyin/angle.h"
#include <cstdio>
#include <initializer_list>
int main(){
 using namespace taiyin;
 using namespace taiyin::astrology;
 using namespace taiyin::runtime;
 const char* paths[]={"tests/data/de441-600y"};
 EphemerisRuntimeConfig config;
 config.source_paths=paths;
 config.source_path_count=1;
 config.load_packaged_data=false;
 if(!initialize_global_ephemeris_runtime(config))return 7;
 NativeCalcContext c;
 const double d=TAIYIN_DEG_TO_RAD;
 for(double lat:{39.9167,-33.8,0.0}) for(int i=0;i<14;i++){
  double a=(lat<0?354.3:123.456)*d,b=lat*d,e=23.436*d;
  HouseResult h;
  if(calc_houses_from_armc(a,b,e,i,&h))return 1;
  printf("[\"h\",%.12g,%.12g,%d",a/d,lat,i);
  for(double x:h.cusp_longitude_rad)printf(",%.16g",x/d);
  puts("]");
  if((i>=3&&i<=9)||i==13)for(double l:{0.,41.,178.,315.}) {
    HousePositionResult p;
    if(calc_house_position_from_ecliptic(a,b,e,i,l*d,5.25*d,0,&p))return 2;
    printf("[\"p\",%.12g,%.12g,%d,%g,%.16g]\n",a/d,lat,i,l,p.continuous_house_position);
  }
 }
 for(int j:{2378495,2415020,2451545,2460409,2524595}){
  SplitJulianDate t(j,0);
  for(int id:{0,1,3,5,17,27,28,29,35}){
    double v;
    if(calc_ayanamsha_tt(&c,id,t,0,&v))return 3;
    printf("[\"a\",%d,%d,%.16g]\n",j,id,v/d);
  }
  LunarNodePosition n;
  NativeCalcContext geo=c;
  native_context_set_geocentric_observer(&geo,TAIYIN_BODY_EARTH,TAIYIN_BODY_EARTH);
  geo.apparent_options.output_frame_id=TAIYIN_APPARENT_FRAME_ICRF;
  CartesianState state;
  if(calc_state_tt(&geo,TAIYIN_BODY_MOON,t,TAIYIN_NATIVE_POSITION_TRUEPOS,&state,nullptr))return 8;
  auto pos=state.position_au,vel=state.velocity_au_per_day;
  printf("[\"v\",%d,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g]\n",j,pos.x,pos.y,pos.z,vel.x,vel.y,vel.z);
  LunarApsisPosition p;
  for(auto k:{TAIYIN_LUNAR_NODE_ASCENDING,TAIYIN_LUNAR_NODE_DESCENDING}){
    if(calc_lunar_mean_node_tt(&c,t,k,0,&n,nullptr))return 4;
    printf("[\"m\",%d,\"mean-%snode\",%.16g,0,%.16g]\n",j,k?"descending-":"",n.longitude_rad/d,n.longitude_rate_rad_per_day/d);
    if(calc_lunar_true_node_tt(&c,t,k,TAIYIN_NATIVE_POSITION_TRUEPOS,&n,nullptr))return 5;
    printf("[\"m\",%d,\"true-%snode\",%.16g,0,%.16g]\n",j,k?"descending-":"",n.longitude_rad/d,n.longitude_rate_rad_per_day/d);
  }
  for(int i=0;i<3;i++){
    if(i==0?calc_lunar_mean_apogee_tt(&c,t,0,&p,nullptr):i==1?calc_lunar_osculating_apogee_tt(&c,t,TAIYIN_NATIVE_POSITION_TRUEPOS,&p,nullptr):calc_lunar_fitted_apogee_tt(&c,t,0,&p,nullptr))return 6;
    printf("[\"m\",%d,\"%s-lilith\",%.16g,%.16g,%.16g]\n",j,i==0?"mean":i==1?"osculating":"fitted",p.longitude_rad/d,p.latitude_rad/d,p.longitude_rate_rad_per_day/d);
  }
 }
}
