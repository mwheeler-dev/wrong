export type OpsTab="draft"|"scheduled"|"live"|"review"|"exception"|"archive";
export type OpsRecord={
 id:string;kind:"draft"|"question";queue:OpsTab;status:string;text:string;category:string;resolutionCriteria:string;sourceUrl:string|null;
 publishDate:string;closesToPredictionsAt:string;resolutionDate:string;updatedAt:string;predictionsCount:number;open:boolean;
 context?:string|null;contextSourceUrl?:string|null;contextSourceResearched?:boolean;trendingSource?:string|null;
 staleEvidence?:boolean;review?:{state:string;answer:string|null;reason:string;sourceUrl:string|null;checkedAt:string;nextCheckAt:string|null;approvedAt:string|null;questionVersion:string;attempts:number}|null;
 correctAnswer?:string|null;correctCalls?:number;edgeAwarded?:number;edgeLost?:number;resolvedAt?:string|null;
};
export type OpsJob={id:string;kind:string;status:string;createdAt:string;startedAt:string|null;finishedAt:string|null;result:string|null};
export type OpsSnapshot={
 now:string;settings:{enabled:boolean;autoPublish:boolean;dailyTarget:number;reserveTarget:number;durationWeights:number[];lastGenerationAt:string|null;lastResearchAt:string|null;lastCycleAt:string|null;workerHeartbeatAt:string|null};
 counts:Record<OpsTab,number>;rows:Record<OpsTab,OpsRecord[]>;supply:{fresh:number;open:number;closingSoon:number;openTomorrow:number;reserve:number;due:number;expiredDrafts:number;mix:{bucket:number;label:string;weight:number;open:number;reserve:number;target:number;dailyTarget:number;gap:number}[];beyond:number;exposed:number[];audit:{blocks:number;balanced:number}};
 rejected:OpsRecord[];archivePage:number;archivePages:number;archiveTotal:number;archiveSearch:string;
 jobs:OpsJob[];activity:{id:string;message:string;createdAt:string}[];aiConfigured:boolean;
};


