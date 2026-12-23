import { NextRequest, NextResponse } from "next/server";
import Supercluster from "supercluster";
import { listJournals } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { JournalRecord, MapClusterFeature } from "@/lib/types";

type PointProps = {
  record: JournalRecord;
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const zoomParam = Number(searchParams.get("zoom") ?? "12");
  const zoom = Number.isFinite(zoomParam) ? Math.max(2, Math.min(20, Math.round(zoomParam))) : 12;

  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      {
        error: "Silakan masuk terlebih dahulu.",
        features: [],
        zoom,
        totalPlaces: 0,
        totalPhotos: 0,
      },
      { status: 401 }
    );
  }

  const category = searchParams.get("category") || undefined;
  const search = searchParams.get("search") || undefined;

  const bboxParam = searchParams.get("bbox");
  let bbox: [number, number, number, number] = [-180, -85, 180, 85];
  if (bboxParam) {
    const parts = bboxParam.split(",").map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      bbox = [parts[0], parts[1], parts[2], parts[3]];
    }
  }

  const journals = await listJournals({
    userId: session.role === "admin" ? undefined : session.userId,
    category,
    search,
    limit: 500,
  });

  const points: GeoJSON.Feature<GeoJSON.Point, PointProps>[] = journals.map((record) => ({
    type: "Feature",
    geometry: {
      type: "Point",
      coordinates: [record.longitude, record.latitude],
    },
    properties: { record },
  }));

  const index = new Supercluster<PointProps>({
    radius: 68,
    maxZoom: 16,
  });
  index.load(points);

  const rawClusters = index.getClusters(bbox, zoom);

  const features: MapClusterFeature[] = rawClusters.map((feat) => {
    const [lng, lat] = feat.geometry.coordinates;
    const isCluster = Boolean(feat.properties && "cluster" in feat.properties && feat.properties.cluster);

    if (isCluster) {
      const clusterId = Number((feat.properties as { cluster_id: number }).cluster_id);
      const count = Number((feat.properties as { point_count: number }).point_count);
      const leaves = index.getLeaves(clusterId, 12);
      const primary = leaves[0]?.properties.record;
      const totalPhotos = leaves.reduce(
        (sum, l) => sum + (l.properties.record.payload.photos?.length || 1),
        0
      );

      return {
        id: `cluster-${clusterId}`,
        isCluster: true,
        count: totalPhotos > count ? totalPhotos : count,
        latitude: lat,
        longitude: lng,
        previewPhoto: primary?.payload.photos?.[0]?.url || "",
        previewArtKey: primary?.payload.artKey,
        title: primary ? `Klaster ${primary.payload.area}` : `${count} tempat`,
        area: primary?.payload.area,
        rating: primary?.rating,
        category: primary?.category,
        note: primary?.payload.note,
        recordIds: leaves.map((l) => l.properties.record.id),
        expansionZoom: index.getClusterExpansionZoom(clusterId),
      };
    }

    const r = (feat.properties as PointProps).record;
    return {
      id: r.id,
      isCluster: false,
      count: r.payload.photos?.length || 1,
      latitude: lat,
      longitude: lng,
      previewPhoto: r.payload.photos?.[0]?.url || "",
      previewArtKey: r.payload.artKey,
      title: r.title,
      rating: r.rating,
      category: r.category,
      note: r.payload.note,
      area: r.payload.area,
      recordIds: [r.id],
    };
  });

  const totalPhotos = journals.reduce((s, r) => s + (r.payload.photos?.length || 1), 0);

  return NextResponse.json({
    features,
    zoom,
    totalPlaces: journals.length,
    totalPhotos,
  });
}
