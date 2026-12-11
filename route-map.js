let cleanup;

export function closeRouteMap(){
 cleanup?.();
 cleanup=undefined;
}

export function openRouteMap(root){
 const canvas=root.querySelector('[data-route-map]');
 if(!canvas)return;
 const status=root.querySelector('.route-status');
 const button=root.querySelector('[data-show-route]');
 const L=window.L;
 if(!L){status.textContent='Map could not load. Open Google Maps for directions.';button.disabled=true;return;}
 const destination=canvas.dataset.routeMap.split(',').map(Number);
 const map=L.map(canvas,{scrollWheelZoom:false}).setView(destination,15);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
  maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
 }).addTo(map);
 const marker=(coordinates,color,label)=>L.circleMarker(coordinates,{
  radius:8,color:'#fff',weight:2,fillColor:color,fillOpacity:1
 }).bindTooltip(label,{direction:'top'}).addTo(map);
 marker(destination,'#25bd9b','Destination');
 const request=new AbortController();
 let routeLayer, originMarker, active=true;
 cleanup=()=>{active=false;request.abort();map.remove();};
 const reset=message=>{status.textContent=message;button.disabled=false;};
 button.addEventListener('click',()=>{
  if(!navigator.geolocation){reset('Location is unavailable. Open Google Maps for directions.');return;}
  button.disabled=true;
  status.textContent='Getting your current location…';
  navigator.geolocation.getCurrentPosition(async ({coords})=>{
   if(!active)return;
   const origin=[coords.latitude,coords.longitude];
   routeLayer?.remove();
   originMarker?.remove();
   originMarker=marker(origin,'#4196ff','Your location');
   map.fitBounds([origin,destination],{padding:[24,24],maxZoom:16});
   status.textContent='Finding a driving route…';
   const points=[origin,destination].map(([lat,lng])=>lng+','+lat).join(';');
   try{
    const response=await fetch('https://routing.openstreetmap.de/routed-car/route/v1/driving/'+points+'?overview=full&geometries=geojson',{
     signal:AbortSignal.any([request.signal,AbortSignal.timeout(12000)])
    });
    if(!response.ok)throw new Error('Route service unavailable');
    const data=await response.json();
    if(!active)return;
    const route=data.routes?.[0];
    if(!route?.geometry?.coordinates?.length){reset('No driving route found. You can open Google Maps to check other options.');return;}
    routeLayer=L.geoJSON(route.geometry,{style:{color:'#087f76',weight:6,opacity:.94}}).addTo(map);
    map.fitBounds(routeLayer.getBounds().extend([origin,destination]),{padding:[28,28],maxZoom:17});
    reset((route.distance/1000).toFixed(1)+' km · About '+Math.max(1,Math.round(route.duration/60))+' min by car');
    button.textContent='Update route';
   }catch{
    if(active)reset('Could not load a driving route. Try again or open Google Maps.');
   }
  },error=>{
   if(active)reset(error.code===1?'Allow location access to see a route from where you are.':'Could not get your location. Try again or open Google Maps.');
  },{enableHighAccuracy:true,timeout:10000,maximumAge:15000});
 });
}
