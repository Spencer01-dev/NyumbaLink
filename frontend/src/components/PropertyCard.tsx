import Link from "next/link";
import "@/app/nl.css";

type Property = {
  id:string; property_code:string; title:string; monthly_rent:number;
  bedrooms:number; bathrooms:number;
  locations?:{county:string;town:string;estate:string|null};
  property_categories?:{name:string};
  property_images?:{storage_path:string;is_cover:boolean;url?:string|null}[];
};

export default function PropertyCard({ property }: {property:Property}) {
  const cover = property.property_images?.find(x=>x.is_cover) || property.property_images?.[0];
  const imgUrl = cover?.url || (cover?.storage_path?.startsWith("/") ? cover.storage_path : "/images/hero-kiirua.jpg");
  return <article className="nl-box">
    <div className="nl-photo" role="img" aria-label={property.title} style={{backgroundImage:`url("${imgUrl}")`}}/>
    <div className="nl-price">KSh {Number(property.monthly_rent).toLocaleString("en-KE")} <small className="nl-muted">per month</small></div>
    <p className="nl-muted">{property.bedrooms} bed, {property.bathrooms} bath, {property.property_categories?.name}</p>
    <Link href={`/properties/${property.id}`}>{property.title}</Link>
    <p className="nl-muted">{property.locations?.estate || property.locations?.town}, {property.locations?.county}</p>
  </article>;
}
